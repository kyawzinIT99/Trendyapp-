// Pip's Meal Box: four spaces, and the foods for each one. [file name, how it is said in a sentence]
export const SPACES = [
  { id: 'grain', name: 'Rice & bread', foods: [['rice', 'rice'], ['noodles', 'noodles'], ['bread', 'bread'], ['corn', 'corn'], ['rice-ball', 'a rice ball'], ['sandwich', 'a sandwich'], ['dumpling', 'a dumpling'], ['pancakes', 'pancakes']] },
  { id: 'veg', name: 'Vegetables', foods: [['carrot', 'a carrot'], ['cucumber', 'a cucumber'], ['tomato', 'a tomato'], ['broccoli', 'broccoli'], ['pumpkin', 'a pumpkin'], ['mushroom', 'a mushroom'], ['potato', 'a potato'], ['peas', 'peas']] },
  { id: 'main', name: 'Egg, fish, beans', foods: [['egg', 'an egg'], ['fish', 'fish'], ['beans', 'beans'], ['chicken', 'chicken'], ['cheese', 'cheese'], ['tofu', 'tofu'], ['prawn', 'a prawn'], ['milk', 'milk']] },
  { id: 'fruit', name: 'Fruit', foods: [['apple', 'an apple'], ['banana', 'a banana'], ['orange', 'an orange'], ['watermelon', 'watermelon'], ['grapes', 'grapes'], ['pineapple', 'pineapple'], ['strawberry', 'a strawberry'], ['mango', 'a mango'], ['pear', 'a pear'], ['dragon-fruit', 'dragon fruit']] },
];
export const ROOM = 3; // Foods that fit in one space.
const said = Object.fromEntries(SPACES.flatMap(s => s.foods));
export const label = id => id.replace('-', ' ');
export const EMPTY = Object.fromEntries(SPACES.map(s => [s.id, []]));
export const inBox = box => SPACES.flatMap(s => box[s.id]);
// Tap a food: it goes in its own space. If the space is full, the food that has been there longest goes back.
export const put = (box, space, id) => ({ ...box, [space]: [...box[space].filter(f => f !== id), id].slice(-ROOM) });
export const take = (box, space, id) => ({ ...box, [space]: box[space].filter(f => f !== id) });
export function boxSentence(box) {
  const all = inBox(box).map(id => said[id]);
  return all.length ? `I have ${all.length > 1 ? all.slice(0, -1).join(', ') + ' and ' : ''}${all.at(-1)}.` : '';
}
