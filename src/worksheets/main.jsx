import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Download, Play, Shuffle } from 'lucide-react';
import { PICTURES } from '../coloring/catalog.js';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import { storyThemes } from '../coloring/stories.js';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { storyPath } from '../gift/offers.js';
import { saveBlobFile } from '../services/nativeDownload.js';
import { tally, tallyOnce } from '../report.js';
import { readStudioLang, saveStudioLang, STUDIO_LANGS } from '../services/studioLocale.js';
import Player from './Player.jsx';
import { ANSWERS, buildSheets, forPlaying, list, MAX_NAMES, NAME_LENGTH } from './build.js';
import { memoryCards, pictureSudoku, secretPicture, SHELVES, spotDifference } from './games.js';
import { DOTS, dotToDot, matching, MAX_WORDS, maze, mirror, counting, storyOrder, STORY_PLOTS, STORY_SCENES, wordSearch } from './puzzles.js';
import { drawSheet, loadPictures, sheetsToPdf } from './sheets.js';
import { say } from './words.js';
import './worksheets.css';

const APP = import.meta.env.VITE_MOBILE_APP === '1';
const FILE = APP ? 'index.html' : '';
const ASKED = new URLSearchParams(location.search);
const STORIES = storyThemes(Object.fromEntries(PICTURES.map(p => [p.artId, p]))).map(s => ({ ...s, id: s.id.slice(6) })).filter(s => STORY_PLOTS[s.id]).map(s => ({ id: s.id, name: s.label, chapters: s.pages.map(p => ({ artId: p.artId, story: p.story })) }));
const TYPES = ['book', 'mini', 'secret', 'spot', 'cards', 'story', 'sudoku', 'dots', 'mirror', 'birthday', 'match', 'words', 'maze', 'trace', 'count'];
const FILES = { book: 'activity-book', story: 'story-order', birthday: 'birthday-page', dots: 'dot-to-dot', mirror: 'other-half', match: 'matching', trace: 'name-tracing', words: 'word-search', maze: 'maze', count: 'counting', secret: 'secret-picture', spot: 'spot-the-difference', sudoku: 'picture-sudoku', cards: 'memory-cards', mini: 'fold-up-book' };
// A name typed on the Birthday page comes along in this tab.
const FROM_BIRTHDAY = (() => { try { const v = JSON.parse(sessionStorage.getItem('trendy_ws_child')); return { name: typeof v?.name === 'string' ? v.name : '', age: v?.age >= 1 && v.age <= 12 ? Math.floor(v.age) : 0 }; } catch { return { name: '', age: 0 }; } })();
const newSeed = () => Math.floor(Math.random() * 1e9);

function levels(type, t) {
  const age = a => t('ages', { a }), names = ['easy', 'medium', 'hard'].map(k => t(k));
  const hints = {
    book: [age('4–5'), age('5–6'), age('7+')], words: [t('l_across'), t('l_diag'), t('l_back')], maze: [age('4–5'), age('6–7'), age('8+')], count: [age('3–4'), age('4–5'), age('5–6')],
    story: Object.values(STORY_SCENES).map(n => t('n_scenes', { n })), dots: Object.values(DOTS).map(n => t('n_dots', { n })), match: [age('3–4'), age('4–5'), age('5–7')], mirror: [age('4–5'), age('6–7'), age('8+')],
    secret: [age('4–5'), age('6–7'), age('8+')], spot: Object.values(SHELVES).map(s => t('p_spot_n', { n: s[2] })), sudoku: ['4 × 4', '4 × 4', '6 × 6'], cards: [age('3–4'), age('4–5'), age('5–7')],
  }[type];
  const own = { count: [5, 9, 12].map(n => t('to_n', { n })), match: [t('l_shadow'), t('l_number'), t('l_word')], mirror: [t('l_trace'), t('l_grid'), t('l_none')], secret: [t('l_numbers'), t('l_sums'), t('l_times')], cards: [t('l_same'), t('l_number'), t('l_word')] }[type] || names;
  return ['easy', 'medium', 'hard'].map((id, i) => [id, own[i], hints[i]]);
}

function Page({ sheet, paper, width, label, ready }) {
  const canvas = useRef(null);
  useEffect(() => {
    if (!ready || !sheet) return undefined;
    let live = true;
    loadPictures(sheet).catch(() => {}).then(() => { if (live) drawSheet(canvas.current, sheet, paper, width); });
    return () => { live = false; };
  }, [sheet, paper, width, ready]);
  return <canvas ref={canvas} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

function samples(lang) {
  const name = list(say(lang, 'd_names'))[0], story = STORIES[0];
  return {
    book: { type: 'cover', lang, word: name }, story: { type: 'story', lang, name: story.name, scenes: storyOrder(story, 'medium', 3) }, birthday: { type: 'birthday', lang, word: name, age: 5 },
    dots: { type: 'dots', lang, puzzle: dotToDot('medium', 1, 'rocket') }, mirror: { type: 'mirror', lang, puzzle: { art: 'butterfly', help: 'grid' } }, match: { type: 'match', lang, puzzle: matching('easy', 8) },
    trace: { type: 'trace', lang, word: name }, words: { type: 'words', lang, level: 'easy', title: '', puzzle: wordSearch(list(say(lang, 'd_words')).slice(0, 5), 'easy', 4) },
    maze: { type: 'maze', lang, puzzle: maze('easy', 7) }, count: { type: 'count', lang, puzzle: counting('easy', 5) },
    secret: { type: 'secret', lang, answers: true, puzzle: secretPicture('easy', 2, 'chick') }, spot: { type: 'spot', lang, puzzle: spotDifference('easy', 3) }, sudoku: { type: 'sudoku', lang, puzzle: pictureSudoku('easy', 4) },
    cards: { type: 'cards', lang, word: name, puzzle: memoryCards('easy', 6) }, mini: { type: 'leaf', lang, word: name, n: 0 },
  };
}

// Where each worksheet carries on in the rest of Trendy.
function nextStep(type, story, lang) {
  const paint = ['go_paint', `../coloring/${FILE}?paint=1&lang=${lang}`], draw = ['go_draw', `../coloring/${FILE}?draw=1&lang=${lang}`], birthday = ['go_birthday', `../birthday/${FILE}?lang=${lang}`], stories = ['go_stories', `../coloring/${FILE}?view=stories&lang=${lang}`];
  return { book: [birthday, stories], story: [['go_story', storyPath({ id: story.id }, lang) + FILE], paint], birthday: [birthday, paint], dots: [draw, paint], mirror: [draw, paint], match: [paint, stories], trace: [stories, draw], words: [stories, paint], maze: [paint, stories], count: [paint, stories], secret: [paint, draw], spot: [stories, paint], sudoku: [paint, draw], cards: [birthday, stories], mini: [stories, draw] }[type];
}

function WorksheetMaker() {
  const [lang, setLang] = useState(() => readStudioLang('en'));
  const t = (key, values) => say(lang, key, values);
  const [type, setType] = useState(TYPES.includes(ASKED.get('type')) ? ASKED.get('type') : 'book');
  // Until someone types, these follow the language.
  const [typed, setTyped] = useState(FROM_BIRTHDAY.name ? { child: FROM_BIRTHDAY.name } : {});
  const names = typed.names ?? t('d_names'), child = typed.child ?? list(t('d_names'))[0], words = typed.words ?? t('d_words'), title = typed.title ?? t('d_title');
  const [age, setAge] = useState(FROM_BIRTHDAY.age || 5);
  const [storyId, setStoryId] = useState(STORIES.some(s => s.id === ASKED.get('story')) ? ASKED.get('story') : 'stars');
  const story = STORIES.find(s => s.id === storyId) || STORIES[0];
  const [level, setLevel] = useState('easy');
  const [copies, setCopies] = useState(1);
  const [answers, setAnswers] = useState(true);
  const [paper, setPaper] = useState('a4');
  const [seed, setSeed] = useState(newSeed);
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [playing, setPlaying] = useState(false);
  const form = useRef(null);
  useEffect(() => { loadColoringFonts().catch(() => {}).finally(() => setReady(true)); }, []);
  useEffect(() => { document.documentElement.lang = lang; document.title = `${say(lang, 'title')} | Trendy`; }, [lang]);

  const thumbs = useMemo(() => samples(lang), [lang]);
  const sheets = useMemo(() => buildSheets({ type, lang, names, child, age, words, title, story, level, copies, seed, answers }), [type, lang, names, child, age, words, title, story, level, copies, seed, answers]);
  const page = Math.min(at, Math.max(0, sheets.length - 1));
  const skipped = type === 'words' ? wordSearch(list(words), level, 1).skipped : [];
  const reset = () => { setAt(0); setMessage(null); };
  const type_ = key => event => { const { value } = event.target; setTyped(v => ({ ...v, [key]: value })); reset(); };
  const aged = type === 'book' || type === 'birthday', person = aged || type === 'cards' || type === 'mini', plain = type === 'trace' || type === 'birthday' || type === 'mini';
  const paperName = paper === 'a4' ? 'A4' : 'US Letter';

  function choose(id) {
    setType(id); reset();
    if (window.innerWidth <= 820) requestAnimationFrame(() => form.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }
  useEffect(() => { tallyOnce('sheet.open'); }, []);
  async function save() {
    setBusy(0); setMessage(null);
    try {
      const blob = await sheetsToPdf(sheets, paper, setBusy);
      const saved = await saveBlobFile(blob, `trendy-${FILES[type]}.pdf`);
      if (!saved?.ok && !saved?.cancelled) throw new Error(saved?.error || 'Save failed');
      if (saved?.ok) tally('sheet.save');
      if (saved?.ok) setMessage({ text: t('saved', { paper: paperName }) });
    } catch { setMessage({ bad: true, text: t('failed') }); }
    finally { setBusy(null); }
  }

  return <>
    <header className="ws-top"><a href={APP ? '../coloring/index.html?lang=' + lang : '../'}><ArrowLeft size={18} aria-hidden="true" /> Trendy</a>
      <select aria-label={t('language')} data-testid="ws-lang" value={lang} onChange={e => { setLang(saveStudioLang(e.target.value)); reset(); }}>{STUDIO_LANGS.map(l => <option key={l.id} value={l.id}>{l.native}</option>)}</select></header>
    <main className="ws">
      <div className="ws-title"><div><h1>{t('title')}</h1><p>{t('intro')}</p></div><img src="../pip.webp" alt="" width="404" height="374" /></div>

      <div className="ws-types" role="group" aria-label={t('kind')}>
        {TYPES.map(id => <button key={id} type="button" aria-pressed={type === id} data-testid={'ws-' + id} onClick={() => choose(id)}>
          <span className="ws-thumb"><Page sheet={thumbs[id]} paper="a4" width={260} ready={ready} /></span>
          <strong>{t('k_' + id)}</strong><small>{t('k_' + id + '2')}</small>
        </button>)}
      </div>

      <form className="ws-form" ref={form} onSubmit={e => { e.preventDefault(); save(); }}>
        {type === 'trace' && <label className="ws-field">{t('names')}
          <textarea data-testid="ws-names" rows={6} value={names} onChange={type_('names')} spellCheck="false" />
          <small>{list(names).length > MAX_NAMES ? t('names_many', { n: MAX_NAMES }) : list(names).some(n => [...n].length > NAME_LENGTH) ? t('names_long', { n: NAME_LENGTH }) : t('names_h')}</small></label>}
        {person && <div className={aged ? 'ws-pair' : undefined}>
          <label className="ws-field">{t('child')} <input data-testid="ws-child" value={child} maxLength={NAME_LENGTH} onChange={type_('child')} autoComplete="off" /></label>
          {aged && <label className="ws-field">{t('age')} <select value={age} onChange={e => { setAge(Number(e.target.value)); setMessage(null); }}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>}
        </div>}
        {(type === 'story' || type === 'book') && <label className="ws-field">{t('story')}
          <select data-testid="ws-story-pick" value={story.id} onChange={e => { setStoryId(e.target.value); setMessage(null); }}>{STORIES.map(s => <option key={s.id} value={s.id}>{lang === 'my' ? s.name.my : s.name.en}</option>)}</select>
          {t('story_en') && <small>{t('story_en')}</small>}</label>}
        {type === 'words' && <>
          <label className="ws-field">{t('heading')} <input value={title} maxLength={40} onChange={type_('title')} /></label>
          <label className="ws-field">{t('words')}
            <textarea data-testid="ws-list" rows={4} value={words} onChange={type_('words')} spellCheck="false" />
            <small>{skipped.length ? t('words_out', { list: skipped.join(', '), n: MAX_WORDS }) : t('words_n', { n: MAX_WORDS })}</small></label>
        </>}
        {!plain && <fieldset className="ws-field"><legend>{t('level')}</legend>
          <div className="ws-levels">{levels(type, t).map(([id, label, hint]) => <button key={id} type="button" aria-pressed={level === id} onClick={() => { setLevel(id); reset(); }}>{label}<small>{hint}</small></button>)}</div>
        </fieldset>}
        {!plain && type !== 'book' && <label className="ws-field">{t('copies')}
          <select data-testid="ws-copies" value={copies} onChange={e => { setCopies(Number(e.target.value)); reset(); }}>{[1, 2, 5, 10, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}</select></label>}
        {ANSWERS.has(type) && <label className="ws-check"><input type="checkbox" checked={answers} onChange={e => { setAnswers(e.target.checked); reset(); }} /> {t('add_answers')}</label>}
        <label className="ws-field">{t('paper')}
          <select value={paper} onChange={e => setPaper(e.target.value)}><option value="a4">A4</option><option value="letter">US Letter</option></select></label>
        <button type="submit" className="ws-save" data-testid="ws-save" disabled={!ready || !sheets.length || busy !== null}>
          <Download size={19} aria-hidden="true" /> {busy !== null ? t('making', { n: Math.round(busy * 100) }) : sheets.length === 1 ? t('save_1') : t('save_n', { n: sheets.length })}</button>
        <button type="button" className="ws-play" data-testid="ws-play" disabled={!ready || !sheets.length} onClick={() => { tally('sheet.play'); setPlaying(true); }}><Play size={19} aria-hidden="true" /> {t('play')}</button>
        {message && <p className={message.bad ? 'ws-bad' : 'ws-good'} role="status">{message.text}</p>}
        <nav className="ws-more" aria-label={t('more')}><strong>{t('more')}</strong>
          {nextStep(type, story, lang).map(([key, href]) => <a key={key} href={href}>{t(key)} <ArrowRight size={17} aria-hidden="true" /></a>)}</nav>
      </form>

      <section className="ws-preview" aria-label={t('preview')}>
        <div className="ws-paper">{sheets.length ? <Page sheet={sheets[page]} paper={paper} width={1240} ready={ready} label={t('page_of', { a: page + 1, b: sheets.length })} />
          : <p>{t(type === 'words' ? 'need_words' : 'need_name')}</p>}</div>
        <div className="ws-pager">
          <button type="button" aria-label={t('prev')} data-testid="ws-prev" disabled={page === 0} onClick={() => setAt(page - 1)}><ChevronLeft size={20} /></button>
          <span>{t('page_of', { a: sheets.length ? page + 1 : 0, b: sheets.length })}</span>
          <button type="button" aria-label={t('next')} data-testid="ws-next" disabled={page >= sheets.length - 1} onClick={() => setAt(page + 1)}><ChevronRight size={20} /></button>
          {!plain && <button type="button" className="ws-new" data-testid="ws-new" onClick={() => { setSeed(newSeed()); setMessage(null); }}><Shuffle size={17} aria-hidden="true" /> {t('again')}</button>}
        </div>
      </section>
    </main>
    {playing && <Player sheets={forPlaying(sheets)} start={sheets[page]?.answers || type === 'mini' ? 0 : page} lang={lang} onClose={() => setPlaying(false)} />}
    <MobileTabBar active="worksheets" lang={lang} basePrefix="../" />
  </>;
}

createRoot(document.getElementById('root')).render(<WorksheetMaker />);
