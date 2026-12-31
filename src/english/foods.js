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
export const ROOM = 3; // Foods that fit in one space.
const said = Object.fromEntries(SPACES.flatMap(s => s.foods));
const list = ids => { const all = ids.map(id => said[id]); return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0]; };
export const label = id => id.replaceAll('-', ' ');
export const spaceOf = id => SPACES.find(s => s.foods.some(f => f[0] === id)).id;
export const EMPTY = Object.fromEntries(SPACES.map(s => [s.id, []]));
export const inBox = box => SPACES.flatMap(s => box[s.id]);
// Tap a food: it goes in its own space. If the space is full, the food that has been there longest goes back.
export const put = (box, space, id) => ({ ...box, [space]: [...box[space].filter(f => f !== id), id].slice(-ROOM) });
export const take = (box, space, id) => ({ ...box, [space]: box[space].filter(f => f !== id) });
// Drag a food in the box: dropped on another food, the two change places. Dropped in a space, it goes there, first or last.
export function move(box, id, space, onto, first) {
  const from = SPACES.find(s => box[s.id].includes(id))?.id, other = onto || (from !== space && box[space].length >= ROOM ? box[space].at(-1) : '');
  if (!from || other === id) return box;
  if (other) return Object.fromEntries(SPACES.map(s => [s.id, box[s.id].map(f => f === id ? other : f === other ? id : f)]));
  const out = take(box, from, id);
  return { ...out, [space]: first ? [id, ...out[space]] : [...out[space], id] };
}
export const boxSentence = box => inBox(box).length ? `I have ${list(inBox(box))}.` : '';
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
