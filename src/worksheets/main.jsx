import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Shuffle } from 'lucide-react';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import MobileTabBar from '../components/MobileTabBar.jsx';
import { saveBlobFile } from '../services/nativeDownload.js';
import { counting, MAX_WORDS, maze, wordSearch } from './puzzles.js';
import { drawSheet, sheetsToPdf } from './sheets.js';
import './worksheets.css';

const APP = import.meta.env.VITE_MOBILE_APP === '1';
const LANG = new URLSearchParams(location.search).get('lang') || 'en';

const TYPES = [
  ['trace', 'Name tracing', 'Learn to write a name'],
  ['words', 'Word search', 'Use your own words'],
  ['maze', 'Maze', 'Help Pip find the star'],
  ['count', 'Counting', 'Count, write and add'],
];
const LEVELS = {
  words: [['easy', 'Easy', 'Across and down'], ['medium', 'Medium', 'Also diagonal'], ['hard', 'Hard', 'Also backwards']],
  maze: [['easy', 'Easy', 'Ages 4 to 5'], ['medium', 'Medium', 'Ages 6 to 7'], ['hard', 'Hard', 'Ages 8 and up']],
  count: [['easy', 'To 5', 'Ages 3 to 4'], ['medium', 'To 9', 'Ages 4 to 5'], ['hard', 'To 12', 'Ages 5 to 6']],
};
const MAX_NAMES = 40, NAME_LENGTH = 20;
const HINTS = { easy: 'Look across and down.', medium: 'Look across, down and diagonally.', hard: 'Look every way, even backwards!' };
const list = value => value.split(/[\n,]/).map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
const newSeed = () => Math.floor(Math.random() * 1e9);

function buildSheets({ type, names, words, title, level, copies, seed, answers }) {
  if (type === 'trace') return list(names).slice(0, MAX_NAMES).map(word => ({ type, word: [...word].slice(0, NAME_LENGTH).join('') }));
  const make = n => type === 'words' ? wordSearch(list(words), level, seed + n * 104729) : (type === 'maze' ? maze : counting)(level, seed + n * 104729);
  const pages = Array.from({ length: copies }, (_, n) => ({ type, puzzle: make(n), title: type === 'words' ? title.trim() : '', hint: HINTS[level] }));
  if (type === 'words' && !pages[0].puzzle.grid.length) return [];
  return answers ? [...pages, ...pages.map(p => ({ ...p, answers: true }))] : pages;
}

function Page({ sheet, paper, width, label, ready }) {
  const canvas = useRef(null);
  useEffect(() => { if (ready && sheet) drawSheet(canvas.current, sheet, paper, width); }, [sheet, paper, width, ready]);
  return <canvas ref={canvas} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

const SAMPLES = {
  trace: { type: 'trace', word: 'Mia' }, words: { type: 'words', puzzle: wordSearch(['sun', 'moon', 'star', 'cloud', 'rain'], 'easy', 4), title: '', hint: HINTS.easy },
  maze: { type: 'maze', puzzle: maze('easy', 7) }, count: { type: 'count', puzzle: counting('easy', 5) },
};

function WorksheetMaker() {
  const [type, setType] = useState('trace');
  const [names, setNames] = useState('Mia\nOliver\nZoë');
  const [words, setWords] = useState('tiger, elephant, monkey, parrot, turtle, panda, koala, zebra');
  const [title, setTitle] = useState('Animal word search');
  const [level, setLevel] = useState('easy');
  const [copies, setCopies] = useState(1);
  const [answers, setAnswers] = useState(true);
  const [paper, setPaper] = useState('a4');
  const [seed, setSeed] = useState(newSeed);
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  useEffect(() => { loadColoringFonts().catch(() => {}).finally(() => setReady(true)); }, []);

  const sheets = useMemo(() => buildSheets({ type, names, words, title, level, copies, seed, answers }), [type, names, words, title, level, copies, seed, answers]);
  const page = Math.min(at, Math.max(0, sheets.length - 1));
  const skipped = type === 'words' && sheets[0]?.puzzle.skipped || [];
  const tooMany = type === 'trace' && list(names).length > MAX_NAMES;
  const tooLong = type === 'trace' && list(names).some(n => [...n].length > NAME_LENGTH);
  const change = set => event => { set(event.target.value); setAt(0); setMessage(null); };

  async function save() {
    setBusy(0); setMessage(null);
    try {
      const blob = await sheetsToPdf(sheets, paper, setBusy);
      const saved = await saveBlobFile(blob, `trendy-${type === 'words' ? 'word-search' : type === 'trace' ? 'name-tracing' : type === 'maze' ? 'maze' : 'counting'}.pdf`);
      if (!saved?.ok && !saved?.cancelled) throw new Error(saved?.error || 'Save failed');
      if (saved?.ok) setMessage({ text: `Saved. Open the PDF and print it at 100% on ${paper === 'a4' ? 'A4' : 'US Letter'} paper.` });
    } catch { setMessage({ bad: true, text: 'The PDF could not be saved. Please try again.' }); }
    finally { setBusy(null); }
  }

  return <>
    <header className="ws-top"><a href={APP ? '../coloring/index.html?lang=' + LANG : '../'}><ArrowLeft size={18} aria-hidden="true" /> Trendy</a></header>
    <main className="ws">
      <div className="ws-title"><h1>Worksheet Maker</h1><p>Type a name or a few words. Get free pages to print for home or class.</p></div>

      <div className="ws-types" role="group" aria-label="Kind of worksheet">
        {TYPES.map(([id, label, hint]) => <button key={id} type="button" aria-pressed={type === id} data-testid={'ws-' + id} onClick={() => { setType(id); setAt(0); setMessage(null); }}>
          <span className="ws-thumb"><Page sheet={SAMPLES[id]} paper="a4" width={260} ready={ready} /></span>
          <strong>{label}</strong><small>{hint}</small>
        </button>)}
      </div>

      <form className="ws-form" onSubmit={e => { e.preventDefault(); save(); }}>
        {type === 'trace' && <label className="ws-field">Names or words, one on each line
          <textarea data-testid="ws-names" rows={6} value={names} onChange={change(setNames)} spellCheck="false" />
          <small>{tooMany ? `Only the first ${MAX_NAMES} are used.` : tooLong ? `Long names are cut to ${NAME_LENGTH} letters.` : 'Each name gets its own page, so you can make the whole class at once.'}</small></label>}
        {type === 'words' && <>
          <label className="ws-field">Title <input value={title} maxLength={40} onChange={change(setTitle)} /></label>
          <label className="ws-field">Your words
            <textarea data-testid="ws-words" rows={4} value={words} onChange={change(setWords)} spellCheck="false" />
            <small>{skipped.length ? `Left out: ${skipped.join(', ')}. Use up to ${MAX_WORDS} words, each 2 to 14 letters.` : `Up to ${MAX_WORDS} words, in any language. Put a comma between them.`}</small></label>
        </>}
        {type !== 'trace' && <>
          <fieldset className="ws-field"><legend>Level</legend>
            <div className="ws-levels">{LEVELS[type].map(([id, label, hint]) => <button key={id} type="button" aria-pressed={level === id} onClick={() => { setLevel(id); setAt(0); }}>{label}<small>{hint}</small></button>)}</div>
          </fieldset>
          <label className="ws-field">Different pages
            <select value={copies} onChange={e => { setCopies(Number(e.target.value)); setAt(0); }}>{[1, 2, 5, 10, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="ws-check"><input type="checkbox" checked={answers} onChange={e => { setAnswers(e.target.checked); setAt(0); }} /> Add answer pages at the end</label>
        </>}
        <label className="ws-field">Paper
          <select value={paper} onChange={e => setPaper(e.target.value)}><option value="a4">A4</option><option value="letter">US Letter</option></select></label>
        <button type="submit" className="ws-save" data-testid="ws-save" disabled={!ready || !sheets.length || busy !== null}>
          <Download size={19} aria-hidden="true" /> {busy !== null ? `Making the PDF, ${Math.round(busy * 100)}%` : `Save PDF, ${sheets.length} ${sheets.length === 1 ? 'page' : 'pages'}`}</button>
        {message && <p className={message.bad ? 'ws-bad' : 'ws-good'} role="status">{message.text}</p>}
      </form>

      <section className="ws-preview" aria-label="Preview">
        <div className="ws-paper">{sheets.length ? <Page sheet={sheets[page]} paper={paper} width={1240} ready={ready} label={`Page ${page + 1} of ${sheets.length}`} />
          : <p>{type === 'trace' ? 'Type a name to see its page.' : 'Type at least one word to see the puzzle.'}</p>}</div>
        <div className="ws-pager">
          <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => setAt(page - 1)}><ChevronLeft size={20} /></button>
          <span>Page {sheets.length ? page + 1 : 0} of {sheets.length}</span>
          <button type="button" aria-label="Next page" disabled={page >= sheets.length - 1} onClick={() => setAt(page + 1)}><ChevronRight size={20} /></button>
          {type !== 'trace' && <button type="button" className="ws-new" data-testid="ws-new" onClick={() => { setSeed(newSeed()); setMessage(null); }}><Shuffle size={17} aria-hidden="true" /> New puzzle</button>}
        </div>
      </section>
    </main>
    <MobileTabBar active="worksheets" lang={LANG} basePrefix="../" />
  </>;
}

createRoot(document.getElementById('root')).render(<WorksheetMaker />);
