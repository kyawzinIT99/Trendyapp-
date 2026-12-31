import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { boxSentence, EMPTY, FRIENDS, inBox, move, nextOrder, ORDERS, orderSentence, put, ROOM, shelfFor, spaceOf, SPACES, take, thatIs } from '../src/english/foods.js';

const at = p => new URL('../src/english/' + p, import.meta.url), foods = SPACES.flatMap(s => s.foods.map(f => f[0]));

test('every food has its picture and Pip’s recording, once', () => {
  assert.equal(SPACES.length, 5); assert.equal(foods.length, 60); assert.equal(new Set(foods).size, 60);
  for (const id of foods) { assert.ok(existsSync(at(`foods/${id}.webp`)), id); assert.ok(statSync(at(`foods/f-${id}.mp3`)).size > 5000, id); }
  for (const v of ['f-box', 'm-who', 'm-yum-1', 'm-yum-2', 'm-yum-3', ...ORDERS.map((_, i) => 'o-' + (i + 1))]) assert.ok(statSync(at(`foods/${v}.mp3`)).size > 5000, v);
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
  const page = readFileSync(at('main.jsx'), 'utf8'), game = readFileSync(at('mealbox.jsx'), 'utf8') + readFileSync(at('foods.js'), 'utf8') + readFileSync(at('friends.jsx'), 'utf8');
  assert.match(page, /VITE_MOBILE_APP === '1' && import\.meta\.env\.VITE_SHOP_LAB !== '1' \? null : \(\) => import\('\.\/mealbox\.jsx'\)/); assert.doesNotMatch(page, /from '\.\/mealbox/);
  assert.doesNotMatch(game, /localStorage|fetch\(|tally|calorie|healthy|junk/i);
});

test('friends ask for every food, and what they want is always on the shelf', () => {
  assert.deepEqual([...new Set(ORDERS.flat())].sort(), [...foods].sort()); assert.equal(FRIENDS.length, 6);
  for (const o of ORDERS) {
    assert.equal(new Set(o).size, o.length); const shelf = shelfFor(o);
    assert.equal(shelf.length, 8); assert.equal(new Set(shelf).size, 8); assert.ok(o.every(f => shelf.includes(f)));
    let box = EMPTY; for (const f of o) box = put(box, spaceOf(f), f); assert.equal(inBox(box).length, o.length, o.join());
  }
  assert.equal(orderSentence(['rice', 'mango']), 'Can I have rice and a mango, please?'); assert.equal(orderSentence(['egg']), 'Can I have an egg, please?');
  assert.equal(orderSentence(['spaghetti', 'meatballs', 'tomato']), 'Can I have spaghetti, meatballs and a tomato, please?');
  assert.equal(thatIs('peas'), 'Those are peas.'); assert.equal(thatIs('onion'), 'That is an onion.');
});

test('friends start with one food, then two, then three, and do not repeat too soon', () => {
  const seen = []; for (let turn = 0; turn < 60; turn++) seen.push(nextOrder(turn, seen));
  assert.deepEqual(seen.slice(0, 7).map(n => ORDERS[n].length), [1, 1, 2, 2, 2, 3, 3]);
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
  assert.equal(new Set(seen.slice(5, 19)).size, 14);
});

test('foods in the box can be moved and swapped, and none is ever lost', () => {
  const box = { ...EMPTY, grain: ['rice', 'bread'], fruit: ['apple', 'banana', 'mango'], treat: ['milk'] };
  assert.deepEqual(move(box, 'apple', 'fruit', 'mango').fruit, ['mango', 'banana', 'apple']);
  const swapped = move(box, 'rice', 'fruit', 'banana'); assert.deepEqual([swapped.grain, swapped.fruit], [['banana', 'bread'], ['apple', 'rice', 'mango']]);
  const went = move(box, 'milk', 'veg', ''); assert.deepEqual([went.treat, went.veg], [[], ['milk']]);
  assert.deepEqual(move(box, 'bread', 'grain', '', true).grain, ['bread', 'rice']); assert.deepEqual(move(box, 'milk', 'grain', '', true).grain, ['milk', 'rice', 'bread']);
  assert.deepEqual(move(box, 'milk', 'fruit', '').fruit, ['apple', 'banana', 'milk'], 'a full space swaps');
  assert.equal(move(box, 'egg', 'fruit', ''), box);
  let b = box; const all = inBox(box).sort();
  for (let i = 0; i < 400; i += 1) { const f = all[i * 7 % 6], o = all[i * 5 % 6]; b = move(b, f, SPACES[i * 3 % 5].id, i % 3 ? '' : o, i % 2 === 0); assert.deepEqual(inBox(b).sort(), all); assert.ok(SPACES.every(s => b[s.id].length <= ROOM)); }
});
