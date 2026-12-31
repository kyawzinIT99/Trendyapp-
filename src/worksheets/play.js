// The rules for playing a worksheet on screen. Only right moves are kept, so a page is done when it is full.
export const SOLVE = new Set(['words', 'maze', 'count', 'dots', 'match', 'story', 'secret', 'spot', 'sudoku', 'cards']);
export const goal = ({ type, puzzle, scenes }) => ({ words: () => puzzle.answers.length, maze: () => 1, count: () => 8, dots: () => puzzle.points.length, match: () => 5, story: () => scenes.length,
  secret: () => puzzle.cells.length, spot: () => puzzle.changes.length, sudoku: () => puzzle.empty.length, cards: () => puzzle.pairs.length })[type]?.() ?? 0;
export function score(sheet, moves) {
  if (sheet.type === 'maze') return moves.at(-1) === sheet.puzzle.w * sheet.puzzle.h - 1 ? 1 : 0;
  return moves.length;
}
export const done = (sheet, moves) => SOLVE.has(sheet.type) && score(sheet, moves) >= goal(sheet);

// Follows a finger through the maze. Going back shortens the line, and walls stop it.
export function mazeMove({ w, h, open }, path, to) {
  // At the star the maze is won, even if the finger slides on.
  if (to < 0 || to >= w * h || path.at(-1) === w * h - 1) return path;
  const line = path.length ? path : [0], back = line.indexOf(to);
  if (back >= 0) return line.slice(0, back + 1);
  // A quick finger can skip a corner, so look up to three steps ahead, but only along open paths.
  let ends = [[line.at(-1)]];
  for (let step = 0; step < 3; step += 1) {
    ends = ends.flatMap(way => [[1, -w], [2, 1], [4, w], [8, -1]].filter(([side]) => open[way.at(-1)] & side).map(([, d]) => way.at(-1) + d).filter(n => n >= 0 && n < w * h && !way.includes(n)).map(n => [...way, n]));
    const found = ends.find(way => way.at(-1) === to);
    if (found) {
      const cut = found.findLastIndex(n => line.includes(n));
      return [...line.slice(0, line.indexOf(found[cut]) + 1), ...found.slice(cut + 1)];
    }
  }
  return line;
}

// The straight line of letters closest to where the finger went.
export function letterLine([ax, ay], [bx, by], n) {
  const dx = bx - ax, dy = by - ay;
  if (!dx && !dy) return [[ax, ay]];
  const turn = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), sx = Math.round(Math.cos(turn * Math.PI / 4)), sy = Math.round(Math.sin(turn * Math.PI / 4));
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps + 1 }, (_, i) => [ax + sx * i, ay + sy * i]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n);
}
export function foundWord({ answers }, line) {
  const key = cells => cells.map(c => c.join()).join(' '), want = [key(line), key([...line].reverse())];
  return answers.findIndex(a => want.includes(key(Array.from({ length: a.length }, (_, i) => [a.x + a.dx * i, a.y + a.dy * i]))));
}

// Joins every dot that is next in line and close enough to the finger.
export function dotsReached(points, moves, x, y, reach) {
  let n = moves.length;
  while (points && n < points.length && Math.hypot(points[n][0] - x, points[n][1] - y) < reach) n += 1;
  return n === moves.length ? moves : Array.from({ length: n }, (_, i) => i);
}
