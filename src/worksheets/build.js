// Turns what the person chose into the list of pages to print.
import { counting, dotToDot, matching, maze, mirror, splitLetters, storyOrder, wordSearch } from './puzzles.js';
import { memoryCards, pictureSudoku, secretPicture, spotDifference } from './games.js';
import { say } from './words.js';

export const MAX_NAMES = 40, NAME_LENGTH = 20;
export const ANSWERS = new Set(['words', 'maze', 'count', 'dots', 'match', 'story', 'book', 'secret', 'spot', 'sudoku']);
export const list = value => value.split(/[\n,，、]/).map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
export const short = word => [...word].slice(0, NAME_LENGTH).join('');
const PUZZLES = { maze, count: counting, dots: dotToDot, match: matching, mirror, secret: secretPicture, spot: spotDifference, sudoku: pictureSudoku };

export function buildSheets({ type, lang, names, child, age, words, title, story, level, copies, seed, answers }) {
  const page = (kind, n = 0) => {
    const s = seed + n * 104729;
    if (kind === 'words') return { type: kind, lang, level, title: title.trim(), puzzle: wordSearch(list(words), level, s) };
    if (kind === 'story') return { type: kind, lang, name: story.name, scenes: storyOrder(story, level, s) };
    return { type: kind, lang, puzzle: PUZZLES[kind](level, s) };
  };
  const withAnswers = pages => answers ? [...pages, ...pages.filter(p => ANSWERS.has(p.type)).map(p => ({ ...p, answers: true }))] : pages;
  if (type === 'trace') return list(names).slice(0, MAX_NAMES).map(word => ({ type, lang, word: short(word) }));
  const word = short(child.trim());
  if (type === 'birthday') return word ? [{ type, lang, word, age }] : [];
  if (type === 'mini') return word ? [{ type, lang, word }, { type: 'fold', lang }] : [];
  if (type === 'cards') return word ? Array.from({ length: copies }, (_, n) => ({ type, lang, word, puzzle: memoryCards(level, seed + n * 104729) })) : [];
  if (type === 'book') {
    if (!word) return [];
    // The child's own name hides in the word search too.
    const own = splitLetters(word).length > 1 ? [word] : [];
    const search = { type: 'words', lang, level, title: say(lang, 'words_t'), puzzle: wordSearch([...own, ...list(say(lang, 'd_words'))], level, seed) };
    return [{ type: 'cover', lang, word }, ...withAnswers([{ type: 'trace', lang, word }, page('dots', 1), page('count', 2), search, page('match', 3), page('secret', 7), page('mirror', 4), page('spot', 8), page('maze', 5), page('sudoku', 9), page('story', 6),
      { type: 'birthday', lang, word, age }, { type: 'award', lang, word }])];
  }
  const pages = Array.from({ length: copies }, (_, n) => page(type, n));
  return type === 'words' && !pages[0].puzzle.grid.length ? [] : withAnswers(pages);
}

// On screen there are no answer pages, and the fold-up book is read one page at a time.
export const forPlaying = sheets => sheets.filter(s => !s.answers && s.type !== 'fold').flatMap(s => s.type === 'mini' ? Array.from({ length: 8 }, (_, n) => ({ ...s, type: 'leaf', n })) : [s]);
