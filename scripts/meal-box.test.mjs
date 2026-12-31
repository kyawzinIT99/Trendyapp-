import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { boxSentence, EMPTY, FRIENDS, counted, inBox, inSpace, isFull, move, nextOrder, ORDERS, orderSentence, put, ROOM, shelfFor, sizeIn, spaceOf, SPACES, take, thatIs } from '../src/english/foods.js';

const at = p => new URL('../src/english/' + p, import.meta.url), foods = SPACES.flatMap(s => s.foods.map(f => f[0]));

test('every food has its picture and Pip’s recording, once', () => {
  assert.equal(SPACES.length, 5); assert.equal(foods.length, 60); assert.equal(new Set(foods).size, 60);
  for (const id of foods) { assert.ok(existsSync(at(`foods/${id}.webp`)), id); assert.ok(statSync(at(`foods/f-${id}.mp3`)).size > 5000, id); }
  for (const v of ['f-box', 'm-who', 'm-yum-1', 'm-yum-2', 'm-yum-3', ...ORDERS.map((_, i) => 'o-' + (i + 1))]) assert.ok(statSync(at(`foods/${v}.mp3`)).size > 5000, v);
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

const fill = (space, ...ids) => ids.reduce((b, id) => put(b, space, id), EMPTY);
test('the same food can go in again and again until the space is full, and one comes out at a time', () => {
  let box = fill('fruit', 'apple', 'apple', 'apple', 'mango'); assert.equal(box.length, 4); assert.equal(new Set(box.map(f => f.k)).size, 4);
  box = take(box, box[1].k); assert.deepEqual(inBox(box).filter(f => f === 'apple').length, 2);
  for (let i = 0; i < 60; i += 1) box = put(box, 'fruit', 'kiwi');
  assert.equal(inSpace(box, 'fruit').length, ROOM); assert.ok(isFull(box, 'fruit')); assert.ok(!isFull(box, 'treat')); assert.equal(put(box, 'treat', 'milk').length, ROOM + 1);
});

test('foods stand inside their space, in tidy rows until the child moves one', () => {
  for (const s of SPACES) for (let n = 1, box = EMPTY; n <= ROOM; n += 1) {
    box = put(box, s.id, s.foods[0][0]); const all = inSpace(box, s.id);
    assert.ok(all.every(f => f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1)); assert.equal(new Set(all.map(f => f.x.toFixed(3) + f.y.toFixed(3))).size, n, s.id + n);
    assert.ok(sizeIn(s.id, n) >= .42 && sizeIn(s.id, n) <= 1);
  }
});

test('a dragged food stays where it is dropped, the others keep their places, and none is lost', () => {
  const box = fill('fruit', 'apple', 'apple', 'mango'), [a, b, c] = box, went = move(box, a.k, 'fruit', .9, .1), at = (list, f) => list.find(x => x.k === f.k);
  assert.deepEqual([at(went, a).x, at(went, a).y], [.9, .1]); for (const f of [b, c]) assert.deepEqual([at(went, f).x, at(went, f).y], [f.x, f.y]);
  const more = put(went, 'fruit', 'pear'); for (const f of went) assert.deepEqual([at(more, f).x, at(more, f).y], [f.x, f.y], 'one more food moves nothing');
  const swapped = move(box, a.k, 'fruit', 0, 0, c.k); assert.deepEqual([at(swapped, a).x, at(swapped, c).x], [c.x, a.x]);
  const across = move(put(box, 'treat', 'milk'), 4, 'veg', 5, -3); assert.deepEqual(across.find(f => f.k === 4), { k: 4, id: 'milk', s: 'veg', x: 1, y: 0, own: true });
  let full = EMPTY; for (let i = 0; i < ROOM; i += 1) full = put(full, 'veg', 'peas'); full = put(full, 'treat', 'milk'); assert.equal(move(full, ROOM + 1, 'veg', .5, .5), full);
  assert.equal(move(box, 99, 'fruit', 0, 0), box);
});

test('the box makes a correct sentence, and counts', () => {
  assert.equal(boxSentence(EMPTY), ''); assert.equal(boxSentence(fill('main', 'egg')), 'I have an egg.');
  assert.equal(boxSentence(put(put(put(EMPTY, 'fruit', 'banana'), 'veg', 'carrot'), 'grain', 'rice')), 'I have rice, a carrot and a banana.');
  assert.equal(boxSentence(fill('fruit', 'apple', 'apple', 'apple')), 'I have three apples.');
  assert.equal(boxSentence(put(put(fill('grain', 'rice', 'rice'), 'main', 'egg'), 'main', 'egg')), 'I have lots of rice and two eggs.');
  const two = Object.fromEntries(foods.map(id => [id, counted(id, 2)])), ones = SPACES.flatMap(s => s.foods).filter(f => /^an? /.test(f[1]));
  assert.deepEqual(['sandwich', 'tomato', 'potato', 'mango', 'strawberry', 'taco', 'kiwi', 'cookie', 'rice-ball', 'lychee', 'mushroom'].map(id => two[id]), ['two sandwiches', 'two tomatoes', 'two potatoes', 'two mangoes', 'two strawberries', 'two tacos', 'two kiwis', 'two cookies', 'two rice balls', 'two lychees', 'two mushrooms']);
  assert.equal(two.peas, 'lots of peas'); assert.equal(two['ice-cream'], 'lots of ice cream'); assert.equal(counted('apple', 20), 'twenty apples'); assert.equal(counted('apple', 36), '36 apples'); console.log(ones.map(f => two[f[0]]).join(', '));
});
