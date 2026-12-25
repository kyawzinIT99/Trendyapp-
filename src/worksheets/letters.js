// Handwriting letters as single pen strokes, in writing order. Baseline y=0, small letters 50 high,
// capitals 100 high, tails to +50. Each entry is [width, stroke, stroke…].
const BALL = 'M50 -25A25 25 0 1 0 0 -25A25 25 0 1 0 50 -25';
const BELLY = 'M0 -25A25 25 0 1 1 50 -25A25 25 0 1 1 0 -25';
const RING = 'M50 -100A50 50 0 1 0 50 0A50 50 0 1 0 50 -100';

export const LETTERS = {
  a: [50, BALL, 'M50 -50V0'], b: [50, 'M0 -100V0', BELLY], c: [46, 'M46 -39A25 25 0 1 0 46 -11'],
  d: [50, BALL, 'M50 -100V0'], e: [50, 'M0 -25H50A25 25 0 1 0 46 -11'], f: [38, 'M38 -92C30 -104 12 -102 12 -80V0', 'M0 -50H32'],
  g: [50, BALL, 'M50 -50V25A25 25 0 0 1 3 36'], h: [44, 'M0 -100V0', 'M0 -25C0 -58 44 -60 44 -25V0'],
  i: [10, 'M5 -50V0', 'M5 -72V-71'], j: [20, 'M20 -50V30C20 52 4 54 0 44', 'M20 -72V-71'],
  k: [40, 'M0 -100V0', 'M38 -50L0 -20', 'M12 -29L40 0'], l: [10, 'M5 -100V0'],
  m: [72, 'M0 -50V0', 'M0 -27C0 -58 36 -58 36 -27V0', 'M36 -27C36 -58 72 -58 72 -27V0'],
  n: [44, 'M0 -50V0', 'M0 -25C0 -58 44 -60 44 -25V0'], o: [50, 'M25 -50A25 25 0 1 0 25 0A25 25 0 1 0 25 -50'],
  p: [50, 'M0 -50V50', BELLY], q: [58, BALL, 'M50 -50V46L58 38'], r: [30, 'M0 -50V0', 'M0 -26C2 -48 18 -54 30 -46'],
  s: [36, 'M34 -42C26 -54 2 -52 3 -37C4 -22 36 -29 35 -13C34 3 8 3 1 -9'], t: [32, 'M14 -80V-14C14 0 24 2 32 -3', 'M0 -50H30'],
  u: [44, 'M0 -50V-22C0 8 44 8 44 -22V-50', 'M44 -50V0'], v: [44, 'M0 -50L22 0L44 -50'], w: [68, 'M0 -50L17 0L34 -50L51 0L68 -50'],
  x: [40, 'M0 -50L40 0', 'M40 -50L0 0'], y: [44, 'M0 -50L22 0', 'M44 -50L0 50'], z: [40, 'M0 -50H40L0 0H40'],
  A: [72, 'M36 -100L0 0', 'M36 -100L72 0', 'M13 -36H59'], B: [58, 'M0 -100V0', 'M0 -100H28A24 24 0 0 1 28 -52H0H32A26 26 0 0 1 32 0H0'],
  C: [84, 'M84 -84A50 50 0 1 0 84 -16'], D: [72, 'M0 -100V0', 'M0 -100H22A50 50 0 0 1 22 0H0'],
  E: [54, 'M0 -100V0', 'M0 -100H54', 'M0 -52H46', 'M0 0H54'], F: [52, 'M0 -100V0', 'M0 -100H52', 'M0 -52H44'],
  G: [98, 'M84 -84A50 50 0 1 0 98 -46H60'], H: [64, 'M0 -100V0', 'M64 -100V0', 'M0 -52H64'],
  I: [32, 'M16 -100V0', 'M0 -100H32', 'M0 0H32'], J: [40, 'M40 -100V-24C40 8 2 8 0 -20'],
  K: [58, 'M0 -100V0', 'M56 -100L0 -44', 'M14 -57L58 0'], L: [50, 'M0 -100V0H50'],
  M: [80, 'M0 -100V0', 'M0 -100L40 -20L80 -100', 'M80 -100V0'], N: [64, 'M0 -100V0', 'M0 -100L64 0V-100'],
  O: [100, RING], P: [54, 'M0 -100V0', 'M0 -100H28A26 26 0 0 1 28 -48H0'], Q: [100, RING, 'M62 -28L96 6'],
  R: [56, 'M0 -100V0', 'M0 -100H28A26 26 0 0 1 28 -48H0', 'M28 -48L56 0'],
  S: [58, 'M54 -84C42 -106 4 -104 4 -75C4 -44 58 -58 58 -26C58 6 10 6 0 -18'], T: [64, 'M32 -100V0', 'M0 -100H64'],
  U: [64, 'M0 -100V-32C0 10 64 10 64 -32V-100'], V: [70, 'M0 -100L35 0L70 -100'], W: [100, 'M0 -100L25 0L50 -90L75 0L100 -100'],
  X: [62, 'M0 -100L62 0', 'M62 -100L0 0'], Y: [64, 'M0 -100L32 -50', 'M64 -100L32 -50V0'], Z: [58, 'M0 -100H58L0 0H58'],
  0: [52, 'M26 -100A26 50 0 1 0 26 0A26 50 0 1 0 26 -100'], 1: [20, 'M0 -82L18 -100V0'], 2: [54, 'M2 -76C4 -110 52 -108 52 -74C52 -50 20 -30 0 0H54'],
  3: [52, 'M4 -86C16 -108 50 -102 48 -76C46 -56 28 -54 20 -54C34 -54 52 -48 52 -27C52 6 10 6 0 -16'], 4: [58, 'M34 -100L0 -32H58', 'M42 -62V0'],
  5: [54, 'M8 -100L4 -56C20 -70 54 -62 54 -30C54 6 12 6 0 -14', 'M8 -100H48'], 6: [54, 'M44 -100C14 -80 0 -52 0 -27A27 27 0 1 0 27 -54C14 -54 4 -46 1 -34'],
  7: [52, 'M0 -100H52L16 0'], 8: [54, 'M27 -54C-4 -64 2 -100 27 -100C52 -100 58 -64 27 -54C-8 -44 -6 0 27 0C60 0 62 -44 27 -54'],
  9: [52, 'M52 -74A26 26 0 1 0 0 -74A26 26 0 1 0 52 -74V-60C52 -30 40 -12 30 0'],
  '-': [30, 'M0 -34H30'], "'": [8, 'M6 -100L2 -78'], ' ': [34],
};

// Accents, drawn around x=0 just above the letter.
const MARKS = {
  '\u0301': 'M-4 -8L10 -24', '\u0300': 'M4 -8L-10 -24', '\u0302': 'M-12 -8L0 -22L12 -8', '\u030c': 'M-12 -22L0 -8L12 -22',
  '\u0303': 'M-15 -10C-8 -26 6 -4 15 -18', '\u0308': 'M-10 -14V-13M10 -14V-13', '\u030a': 'M0 -24A8 8 0 1 0 0 -8A8 8 0 1 0 0 -24', '\u0304': 'M-14 -14H14',
};
const BELOW = { '\u0327': 'M0 2C12 8 8 22 -6 18', '\u0328': 'M8 0C-4 10 0 20 12 16' };
const GAP = 17;

// Turns text into pen strokes, or null when a letter has no handwriting shape here (Burmese, Thai, Chinese and others).
export function writeText(text) {
  const out = [];
  let x = 0;
  for (const char of text.normalize('NFD').replace(/[’‘]/g, "'")) {
    const last = out.at(-1);
    if (MARKS[char] && last) {
      const small = /[a-z]/.test(last.char);
      // An accent takes the place of the dot on i and j.
      if (/[ij]/.test(last.char) && last.strokes.length === 2) last.strokes.pop();
      last.strokes.push({ d: MARKS[char], dx: last.width / 2, dy: small ? -50 : -100 });
      continue;
    }
    if (BELOW[char] && last) { last.strokes.push({ d: BELOW[char], dx: last.width / 2, dy: 0 }); continue; }
    if (!Object.hasOwn(LETTERS, char)) return null;
    const [width, ...strokes] = LETTERS[char];
    out.push({ char, x, width, strokes: strokes.map(d => ({ d, dx: 0, dy: 0 })) });
    x += width + GAP;
  }
  return { letters: out, width: Math.max(0, x - GAP) };
}

// Where the pen first touches the paper, for the numbered start dots.
export const startOf = stroke => stroke.d.match(/^M(-?[\d.]+) (-?[\d.]+)/).slice(1).map(Number);
