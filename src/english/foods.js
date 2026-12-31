// Pip's Meal Box: five spaces, and the foods for each one. [file name, how it is said in a sentence]
export const SPACES = [
  { id: 'grain', name: 'Rice & bread', foods: [['rice', 'rice'], ['noodles', 'noodles'], ['bread', 'bread'], ['corn', 'corn'], ['rice-ball', 'a rice ball'], ['sandwich', 'a sandwich'], ['dumpling', 'a dumpling'], ['pancakes', 'pancakes'], ['sushi', 'sushi'], ['taco', 'a taco'], ['spring-roll', 'a spring roll'], ['pizza', 'pizza'], ['spaghetti', 'spaghetti'], ['croissant', 'a croissant']] },
  { id: 'veg', name: 'Vegetables', foods: [['carrot', 'a carrot'], ['cucumber', 'a cucumber'], ['tomato', 'a tomato'], ['broccoli', 'broccoli'], ['pumpkin', 'a pumpkin'], ['mushroom', 'a mushroom'], ['potato', 'a potato'], ['peas', 'peas'], ['onion', 'an onion'], ['eggplant', 'an eggplant'], ['pepper', 'a pepper'], ['cabbage', 'cabbage'], ['soup', 'soup']] },
  { id: 'main', name: 'Egg, fish, beans', foods: [['egg', 'an egg'], ['fish', 'fish'], ['beans', 'beans'], ['chicken', 'chicken'], ['cheese', 'cheese'], ['tofu', 'tofu'], ['prawn', 'a prawn'], ['curry', 'curry'], ['sausage', 'a sausage'], ['crab', 'crab'], ['satay', 'satay'], ['meatballs', 'meatballs'], ['yogurt', 'yogurt']] },
  { id: 'fruit', name: 'Fruit', foods: [['apple', 'an apple'], ['banana', 'a banana'], ['orange', 'an orange'], ['watermelon', 'watermelon'], ['grapes', 'grapes'], ['pineapple', 'pineapple'], ['strawberry', 'a strawberry'], ['mango', 'a mango'], ['pear', 'a pear'], ['dragon-fruit', 'dragon fruit'], ['papaya', 'papaya'], ['coconut', 'coconut'], ['lychee', 'a lychee'], ['kiwi', 'a kiwi']] },
  { id: 'treat', name: 'Drinks & treats', foods: [['milk', 'milk'], ['water', 'water'], ['juice', 'juice'], ['cookie', 'a cookie'], ['ice-cream', 'ice cream'], ['cupcake', 'a cupcake']] },
];
// What the friends ask for. Pip has read each one aloud as one sentence: o-1 is the first, and so on.
export const ORDERS = ['rice', 'apple', 'egg', 'banana', 'soup', 'cookie', 'fish', 'carrot',
  'rice mango', 'noodles egg', 'bread cheese', 'sandwich juice', 'sushi cucumber', 'taco tomato', 'pizza water', 'curry rice', 'spring-roll lychee', 'dumpling soup', 'pancakes strawberry', 'chicken corn', 'prawn pepper', 'croissant milk',
  'spaghetti meatballs tomato', 'satay cucumber water', 'rice-ball tofu peas', 'sausage potato onion', 'crab corn coconut', 'yogurt kiwi grapes', 'papaya orange pineapple', 'beans rice eggplant', 'pumpkin mushroom broccoli', 'chicken cabbage carrot', 'pear watermelon ice-cream', 'yogurt dragon-fruit cupcake', 'bread egg milk', 'fish potato peas'].map(o => o.split(' '));
export const FRIENDS = ['cat', 'rabbit', 'bear', 'panda', 'fox', 'dog'];
export const ROOM = 20; // Foods that fit in one space. The same food may be there many times.
const said = Object.fromEntries(SPACES.flatMap(s => s.foods));
const list = ids => join(ids.map(id => said[id]));
export const label = id => id.replaceAll('-', ' ');
export const spaceOf = id => SPACES.find(s => s.foods.some(f => f[0] === id)).id;
// The box is a list of foods: k is its own number, s its space, x and y its place there (0 to 1), and own means the child put it there.
export const EMPTY = [];
export const inSpace = (box, space) => box.filter(f => f.s === space);
export const inBox = box => SPACES.flatMap(s => inSpace(box, s.id).sort((a, b) => a.x - b.x || a.y - b.y)).map(f => f.id);
// How wide a space is for its height, and how big a food may be there, as a part of the height.
const wide = space => space === 'treat' ? 6 : 2;
const rowsFor = (n, w) => { let best = [0, 1]; for (let cols = 1; cols <= n; cols += 1) { const size = Math.min(w / cols, 1 / Math.ceil(n / cols)); if (size > best[0] + .001) best = [size, cols]; } return best; };
export const sizeIn = (space, n) => Math.max(.42, Math.min(1, rowsFor(Math.max(n, 2), wide(space))[0] * (n > 3 ? 1.2 : 1)));
const near = v => Math.min(1, Math.max(0, v));
// Until the child moves something, the foods stand in tidy rows.
function tidy(box, space) {
  const all = inSpace(box, space), n = all.length; if (!n || all.some(f => f.own)) return box;
  const cols = rowsFor(n, wide(space))[1], rows = Math.ceil(n / cols), size = sizeIn(space, n), part = size / wide(space);
  const line = (i, of, own) => own >= 1 ? .5 : near((.5 + (i - (of - 1) / 2) * Math.min(own * .97, 1 / of) - own / 2) / (1 - own));
  const spot = new Map(all.map((f, i) => { const r = Math.floor(i / cols), here = r === rows - 1 ? n - r * cols : cols; return [f.k, { x: line(i % cols, here, part), y: line(r, rows, size) }]; }));
  return box.map(f => spot.has(f.k) ? { ...f, ...spot.get(f.k) } : f);
}
// The emptiest place in a space the child has arranged.
function gap(all, space) {
  let best = { x: .5, y: .5 }, most = -1;
  for (let x = 0; x <= 10; x += 1) for (let y = 0; y <= 4; y += 1) { const far = Math.min(...all.map(f => Math.hypot((f.x - x / 10) * wide(space), f.y - y / 4))); if (far > most) { most = far; best = { x: x / 10, y: y / 4 }; } }
  return best;
}
export const isFull = (box, space) => inSpace(box, space).length >= ROOM;
// Tap a food: one more of it goes in the space.
export function put(box, space, id) {
  if (isFull(box, space)) return box;
  const all = inSpace(box, space), k = Math.max(0, ...box.map(f => f.k)) + 1;
  return tidy([...box, { k, id, s: space, ...(all.some(f => f.own) ? gap(all, space) : { x: .5, y: .5 }) }], space);
}
export const take = (box, k) => tidy(box.filter(f => f.k !== k), box.find(f => f.k === k)?.s);
// Drag a food: it stays where it is dropped, on top of the others. Dropped right on another kind of food, the two change places.
export function move(box, k, space, x, y, onto) {
  const it = box.find(f => f.k === k), other = box.find(f => f.k === onto); if (!it) return box;
  if (other) return box.map(f => f.k === k ? { ...f, s: other.s, x: other.x, y: other.y, own: true } : f.k === onto ? { ...f, s: it.s, x: it.x, y: it.y, own: true } : f);
  if (it.s !== space && isFull(box, space)) return box;
  // Everything else keeps its place from now on, so nothing jumps.
  const rest = box.filter(f => f.k !== k).map(f => f.s === space ? { ...f, own: true } : f);
  return tidy([...rest, { ...it, s: space, x: near(x), y: near(y), own: true }], it.s);
}
const NUMBERS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const many = word => /(s|sh|ch|x|tomato|potato|mango)$/.test(word) ? word + 'es' : word.replace(/rry$/, 'rrie') + 's';
// One apple is "an apple" and three are "three apples". Rice is not counted, so there is "lots of rice".
export function counted(id, n) {
  if (n < 2) return said[id];
  return /^an? /.test(said[id]) ? `${NUMBERS[n - 2] || n} ${many(label(id))}` : `lots of ${said[id]}`;
}
const join = all => all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0];
export const boxSentence = box => { const ids = inBox(box); return ids.length ? `I have ${join([...new Set(ids)].map(id => counted(id, ids.filter(f => f === id).length)))}.` : ''; };
export const orderSentence = order => `Can I have ${list(order)}, please?`;
export const thatIs = id => `${/s$/.test(id) ? 'Those are' : 'That is'} ${said[id]}.`;
// The first two friends ask for one food, the next three for two, and then for three. An order comes back only after all of its size.
export function nextOrder(turn, seen, random = Math.random) {
  const size = turn < 2 ? 1 : turn < 5 ? 2 : 3, all = ORDERS.map((_, i) => i).filter(i => ORDERS[i].length === size), fresh = all.filter(i => !seen.includes(i));
  const from = fresh.length ? fresh : all.filter(i => i !== seen.at(-1));
  return from[Math.floor(random() * from.length)];
}
// Eight foods to choose from, and everything the friend wants is there.
export function shelfFor(order, random = Math.random) {
  const mix = a => a.map(x => [random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  return mix([...order, ...mix(Object.keys(said).filter(id => !order.includes(id))).slice(0, 8 - order.length)]);
}
