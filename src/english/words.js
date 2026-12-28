// Word games for children who are new to English. The picture and Pip's voice carry the meaning before any reading.
// Each word: [word, picture, how Pip says it, a riddle for children who can read a little].
export const PACKS = [
  { id: 'animals', name: 'Animals', tone: 'a8', art: 'ocean-turtle', words: [
    ['turtle', 'ocean-turtle', 'A turtle', 'I carry my house on my back.'], ['crab', 'ocean-crab', 'A crab', 'I walk sideways on the beach.'],
    ['whale', 'ocean-whale', 'A whale', 'I live in the sea, and I am very, very big.'], ['elephant', 'valley-bridge', 'An elephant', 'I have big ears and a long nose.'],
    ['owl', 'cafe-books', 'An owl', 'I sleep in the day and fly at night.'], ['octopus', 'reef-octo', 'An octopus', 'I have eight arms.']] },
  { id: 'move', name: 'On the move', tone: 'a11', art: 'moon-rocket', words: [
    ['bike', 'town-bike', 'A bike', 'I have two wheels. Push my pedals!'], ['train', 'town-train', 'A train', 'I run on rails and stop at stations.'],
    ['rocket', 'moon-rocket', 'A rocket', 'I fly up, up, up to the moon.'], ['boat', 'valley-boat', 'A boat', 'I float on top of the water.'],
    ['submarine', 'ocean-submarine', 'A submarine', 'I travel deep under the sea.'], ['skateboard', 'char-skate-shiba', 'A skateboard', 'Stand on me and roll down the street.']] },
  { id: 'home', name: 'At home', tone: 'a5', art: 'cafe-teapot', words: [
    ['teapot', 'cafe-teapot', 'A teapot', 'I pour hot tea into your cup.'], ['clock', 'cafe-clock', 'A clock', 'I tell you the time.'],
    ['bed', 'cozy-cat-room', 'A bed', 'You sleep in me at night.'], ['umbrella', 'cafe-umbrella', 'An umbrella', 'I keep you dry in the rain.'],
    ['shoe', 'cool-sneaker-pop', 'A shoe', 'I go on your foot.'], ['door', 'valley-gate', 'A door', 'Open me to go inside.']] },
  { id: 'party', name: 'Party time', tone: 'a14', art: 'party-table', words: [
    ['cake', 'party-table', 'A cake', 'I have candles on your birthday.'], ['drum', 'party-band', 'A drum', 'Hit me and I go boom!'],
    ['kite', 'moon-kite', 'A kite', 'I fly in the wind on a string.'], ['letter', 'party-letter', 'A letter', 'Someone wrote me and posted me to you.'],
    ['balloons', 'party-balloons', 'Balloons', 'Blow us up and hold our strings.'], ['teddy bear', 'toy-teddy-shop', 'A teddy bear', 'I am soft. Give me a hug!']] },
  { id: 'space', name: 'Space and robots', tone: 'a11', art: 'moon-rover', words: [
    ['moon', 'moon-ladder', 'The moon', 'You see me in the sky at night. Sometimes I am round.'], ['planet', 'moon-rings', 'A planet', 'I am big and round, and I have a ring.', 'astronaut'],
    ['astronaut', 'moon-garden', 'An astronaut', 'I wear a helmet and work in space.', 'planet'], ['telescope', 'moon-scope', 'A telescope', 'Look through me to see far away.'],
    ['robot', 'moon-rover', 'A robot', 'I am a machine, and I can help you.'], ['city', 'bldg-future-city', 'A city', 'I have tall buildings and busy roads.']] },
  { id: 'stories', name: 'Story time', tone: 'a5', art: 'fantasy-dragon-pagoda', words: [
    ['dragon', 'fantasy-dragon-pagoda', 'A dragon', 'In stories, I fly and breathe fire.'], ['dinosaurs', 'fantasy-dino-jungle', 'Dinosaurs', 'We lived a very long time ago.'],
    ['unicorn', 'fantasy-unicorn-castle', 'A unicorn', 'I look like a horse with one horn.'], ['mermaid', 'fantasy-mermaid-reef', 'A mermaid', 'I am half girl and half fish.'],
    ['treasure', 'reef-chest', 'Treasure', 'Pirates hide me in a box.'], ['key', 'valley-key', 'A key', 'I open a locked door.']] },
  { id: 'outside', name: 'Outside', tone: 'a8', art: 'town-garden', words: [
    ['sunflowers', 'town-garden', 'Sunflowers', 'We are tall and yellow, and we grow in the garden.'], ['ball', 'park-catch', 'A ball', 'Throw me and catch me!'],
    ['picnic', 'cozy-picnic-bear', 'A picnic', 'Friends eat together on the grass.'], ['fox', 'char-pocket-fox', 'A fox', 'I am an orange animal with a big tail.'],
    ['lighthouse', 'reef-light', 'A lighthouse', 'I am a tall tower. My lamp helps ships.'], ['peacock', 'valley-peacock', 'A peacock', 'I am a bird with a beautiful big tail.', 'fox']] },
  { id: 'fun', name: 'Food and fun', tone: 'a14', art: 'park-cakes', words: [
    ['cupcakes', 'park-cakes', 'Cupcakes', 'We are small and sweet, with cream on top.', 'baker'], ['mango', 'park-mango', 'A mango', 'I am a sweet fruit, yellow inside.'],
    ['headphones', 'char-gamer-pop', 'Headphones', 'Put us on your ears to hear music.'], ['singer', 'char-kpop-idol', 'A singer', 'I hold a microphone, and I love songs.'],
    ['baker', 'town-bakery', 'A baker', 'I make bread every morning.', 'cupcakes'], ['tent', 'cafe-tent', 'A tent', 'Sleep inside me when you go camping.']] },
].map(p => ({ ...p, words: p.words.map(([word, art, says, riddle, not]) => ({ word, art, says, riddle, not, voice: 'w-' + word.replace(' ', '-') })) }));

export const GAMES = [['listen', 'Listen'], ['pairs', 'Pairs'], ['jigsaw', 'Jigsaw'], ['spell', 'Spell'], ['riddle', 'Riddles'], ['search', 'Word search']];

// Other words for a question. `not` is a word whose picture would also be a fair answer.
export const others = (words, w, n, mix) => mix(words.filter(o => o !== w && o.word !== w.not)).slice(0, n);
// Every word once, each with three other pictures from the same set.
export const quiz = (words, mix) => mix(words).map(w => ({ ...w, options: mix([w, ...others(words, w, 3, mix)]) }));
export const pairCards = (words, mix) => mix(words.flatMap(w => [{ key: w.word + '-p', w, face: 'picture' }, { key: w.word + '-w', w, face: 'word' }]));
// The letters of a word in a new order, never the finished word.
export function letters(word, mix) {
  const all = [...word.replace(' ', '')]; let out = mix(all);
  for (let i = 0; i < 9 && out.join('') === all.join(''); i += 1) out = mix(all);
  return out.join('') === all.join('') ? [...all].reverse() : out;
}
// Nine pieces where at least six are out of place, so there is always something to do.
export function pieces(mix) {
  const home = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = 0; i < 20; i += 1) { const p = mix(home); if (p.filter((n, at) => n !== at).length > 5) return p; }
  return [8, 0, 1, 2, 3, 4, 5, 6, 7];
}
// A square of letters with every word across or down. The letters between are consonants, so no other word appears by accident.
export const SIZE = 10;
export function wordSearch(words, random = Math.random) {
  const pick = n => Math.floor(random() * n), list = words.map(w => w.word.replace(' ', '')).sort((a, b) => b.length - a.length);
  for (;;) {
    const grid = Array(SIZE * SIZE).fill(''), spots = {};
    const ok = list.every(word => {
      for (let i = 0; i < 300; i += 1) {
        const down = pick(2), a = pick(SIZE - word.length + 1), b = pick(SIZE), cells = [...word].map((_, n) => (down ? (a + n) * SIZE + b : b * SIZE + a + n));
        if (cells.every((c, n) => !grid[c] || grid[c] === word[n]) && !Object.values(spots).some(s => cells.every(c => s.includes(c)))) { cells.forEach((c, n) => { grid[c] = word[n]; }); spots[word] = cells; return true; }
      }
      return false;
    });
    if (!ok) continue;
    const full = grid.map(c => c || 'bcdfghjklmnprstvwz'[pick(18)]), lines = Array.from({ length: SIZE }, (_, n) => full.slice(n * SIZE, n * SIZE + SIZE).join('') + ' ' + full.filter((_, c) => c % SIZE === n).join('')).join(' ');
    if (list.every(word => lines.split(word).length === 2)) return { grid: full, spots };
  }
}
