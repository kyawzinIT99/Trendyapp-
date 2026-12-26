// Real clothes, cut from photos we may use and edit (Pexels licence). Only the cloth is in these files, never a face.
// In a photo frame 450 units high the collar sits on a neck 86 units wide at x = 175. Each picture has 4 points to a unit.
export const OUTFIT_BOX = { x: -30, y: 230, w: 410 };
const HOLE = [[175, 112], [160, 113], [147, 117], [136, 124], [127, 134], [120, 146], [114.5, 157], [109, 164], [106, 168], [106, 171], [108, 185], [113, 200], [118, 217], [122, 230], [130, 242], [140, 253], [154, 262], [167, 268], [175, 269]];
// own = the colours as photographed, mean = how light each part is there, shoulder = the height where it is 1.6 necks wide.
// A habit goes around the face: hole = the left half of its opening, for a head on the job photo guide.
export const CLOTH = {
  navy: { back: true, shoulder: 296, own: { jacket: 'navy', shirt: 'white', tie: 'black' }, mean: { jacket: 40, tie: 42 } },
  charcoal: { back: true, shoulder: 295.5, own: { jacket: 'charcoal', shirt: 'white', tie: 'black' }, mean: { jacket: 64, tie: 44 } },
  plaid: { shoulder: 297, own: { jacket: 'grey', shirt: 'white' }, mean: { jacket: 122 } },
  round: { round: true, shoulder: 292, own: { jacket: 'black', shirt: 'white' }, mean: { jacket: 44 } },
  monk: { shoulder: 286, own: { robe: 'saffron' }, mean: { robe: 111 } },
  shirt: { back: true, shoulder: 300.5, own: { shirt: 'white' }, mean: {} },
  habit: { box: { x: -50, y: 40, w: 450 }, hole: HOLE, own: {}, mean: {} },
};
export const COLOURS = {
  jacket: { navy: [31, 40, 72], black: [31, 32, 36], charcoal: [63, 63, 65], grey: [112, 114, 120], brown: [84, 62, 48] },
  shirt: { white: [255, 255, 255], blue: [201, 222, 246], ivory: [255, 246, 226], pink: [250, 218, 224] },
  tie: { red: [104, 26, 36], navy: [30, 40, 74], blue: [44, 78, 124], silver: [120, 125, 134], green: [30, 74, 58], black: [38, 39, 44] },
  robe: { maroon: [112, 34, 30], saffron: [216, 98, 28], ochre: [134, 84, 36] },
};
/** Which colours each outfit can have. */
export const OUTFITS = { suit: ['jacket', 'shirt', 'tie'], blazer: ['jacket', 'shirt'], round: ['jacket', 'shirt'], shirt: ['shirt'], robe: ['robe'], habit: [] };
/** A robe is worn by the person's own calling, so it is never mixed into a page of different outfits. */
export const isRobe = (look) => look.style === 'robe' || look.style === 'habit';
/** Ready looks for a page with a different outfit in each row. */
export const LOOKS = [['suit', 'navy', 'white', 'red'], ['suit', 'black', 'white', 'silver'], ['blazer', 'grey', 'white', 'red'], ['suit', 'charcoal', 'white', 'blue'], ['suit', 'navy', 'blue', 'navy'], ['blazer', 'navy', 'white', 'red'], ['suit', 'black', 'white', 'black'], ['shirt', 'navy', 'white', 'red']].map(([style, jacket, shirt, tie]) => ({ style, jacket, shirt, tie }));
/** The same for the women's blazer. */
export const LOOKS_ROUND = [['round', 'black', 'white'], ['round', 'navy', 'white'], ['round', 'grey', 'pink'], ['blazer', 'navy', 'white'], ['round', 'brown', 'ivory'], ['round', 'charcoal', 'blue'], ['shirt', 'navy', 'white']].map(([style, jacket, shirt]) => ({ style, jacket, shirt, tie: 'red' }));
/** Two looks with the same key look the same. */
export const lookKey = (look) => [look.style, ...OUTFITS[look.style].map((part) => look[part])].join('-');
/** The photo a look is made from: the one closest to its colour, so the cloth keeps its own folds. */
export const clothOf = (look) => ({ robe: 'monk', blazer: 'plaid', round: 'round', shirt: 'shirt', habit: 'habit' }[look.style] || (['charcoal', 'grey', 'brown'].includes(look.jacket) ? 'charcoal' : 'navy'));

/** Give the cloth other colours. parts: red = jacket, green = shirt, blue = tie; null = one single cloth or none. */
export function dye(d, parts, look, { own, mean }) {
  const names = parts ? ['jacket', 'shirt', 'tie'] : Object.keys(own);
  const jobs = names.map((name, n) => (own[name] && COLOURS[name][look[name]] && look[name] !== own[name] ? { n, rgb: COLOURS[name][look[name]], mean: mean[name] } : null)).filter(Boolean);
  if (!jobs.length) return;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], y = r * 0.299 + g * 0.587 + b * 0.114;
    for (const { n, rgb, mean: m } of jobs) {
      const part = parts ? parts[i + n] / 255 : 1;
      if (part < 0.01) continue;
      // A shirt is white, so a colour is laid over it. Dark cloth keeps only its light and shade.
      const k = m ? (y / m) ** 0.92 : 0;
      for (let c = 0; c < 3; c += 1) { const from = [r, g, b][c], to = m ? rgb[c] * k + Math.max(0, k - 1.5) * 14 : from * rgb[c] / 255; d[i + c] += (Math.min(255, to) - from) * part; }
    }
  }
}
