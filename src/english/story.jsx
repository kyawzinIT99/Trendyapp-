import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, X } from 'lucide-react';
import { tally } from '../report.js';
import { Hear, Pic } from './games.jsx';
import { shuffled } from './progress.js';
import { cheer, hush, speak, wake } from './sound.js';
import happy from './pip-happy.svg';
import surprised from './pip-surprised.svg';
import talking from './pip-talking.svg';
import wellDone from './pip-well-done.svg';

const Say = ({ face, children }) => <div className="em-say"><img src={face} alt="" width="120" height="120" /><div>{children}</div></div>;
const Next = ({ onClick, focus }) => { const at = useRef(null); useEffect(() => { if (focus) at.current?.focus(); }, [focus]); return <button type="button" ref={at} className="em-main" data-testid="em-next" onClick={onClick}>Next <ArrowRight size={22} aria-hidden="true" /></button>; };

function Scene({ s, onNext }) {
  useEffect(() => { speak(s.voice, .4); }, [s]);
  return <><div className="em-art"><Pic w={s} /></div><section className="em-panel"><Say face={talking}><h2>{s.text}</h2><Hear w={s} /></Say><Next onClick={onNext} /></section></>;
}
// The four pictures are mixed. Tap them from first to last.
function Order({ scenes, onNext }) {
  const cards = useMemo(() => { let c = shuffled(scenes); for (let i = 0; i < 9 && c.every((s, at) => s === scenes[at]); i += 1) c = shuffled(scenes); return c; }, [scenes]), [n, setN] = useState(0), [no, setNo] = useState(null), done = n === scenes.length;
  useEffect(() => { speak('order', .3); }, []);
  return <section className="em-panel em-game"><Say face={done ? happy : no ? surprised : talking}><h2>{done ? 'That’s the whole story!' : no ? 'Not yet. What happened before that?' : n ? 'What happened next?' : 'What happened first?'}</h2>{!done && !n && <Hear w={{ voice: 'order' }} />}</Say>
    <div className="em-pics is-four em-order">{cards.map(s => { const at = scenes.indexOf(s), found = at < n; return <button key={s.art} type="button" data-at={at} aria-label={found ? `${at + 1}: ${s.text}` : s.text} className={found ? 'is-right' : no === s ? 'is-wrong' : ''} disabled={found} onClick={() => { if (at === n) { setNo(null); setN(n + 1); speak(s.voice); } else setNo(s); }}><Pic w={s} />{found && <b aria-hidden="true">{at + 1}</b>}</button>; })}</div>
    {done && <Next onClick={onNext} focus />}</section>;
}
function Ask({ q, onNext }) {
  const options = useMemo(() => shuffled(q.pics ? q.pics.map(art => ({ art })) : q.options.map(([text, why]) => ({ text, why }))), [q]), [bad, setBad] = useState(null), [solved, setSolved] = useState(false), right = o => (q.pics ? o.art === q.pics[0] : !o.why);
  useEffect(() => { if (q.voice) speak(q.voice, .3); }, [q]);
  const choose = o => { if (right(o)) { setSolved(true); setBad(null); hush(); } else { setBad(o); if (q.voice) speak('again'); } };
  return <section className="em-panel em-game"><Say face={solved ? happy : bad ? surprised : talking}><h2>{q.ask}</h2>{q.voice && !solved && <Hear w={q} />}</Say>
    {q.pics ? <div className="em-pics is-three">{options.map((o, i) => <button key={o.art} type="button" data-right={right(o) || undefined} aria-label={`Picture ${i + 1}`} className={solved && right(o) ? 'is-right' : bad === o ? 'is-wrong' : ''} disabled={solved} onClick={() => choose(o)}><Pic w={o} /></button>)}</div>
      : <div className="em-options">{options.map(o => <button key={o.text} type="button" data-right={right(o) || undefined} className={solved && right(o) ? 'is-right' : bad === o ? 'is-wrong' : ''} disabled={solved} onClick={() => choose(o)}>{o.text}</button>)}</div>}
    {bad?.why && <p className="em-note" role="status">{bad.why}</p>}{solved && <Next onClick={onNext} focus />}</section>;
}

export default function Story({ story, age, onClose, onDone }) {
  const [at, setAt] = useState(0), all = story.scenes.length + 1 + story.asks.length, order = at === story.scenes.length, over = at === all;
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; hush(); }; }, []);
  const next = () => { hush(); setAt(at + 1); if (at + 1 === all) { cheer(); tally('english.story'); onDone(); } };
  return <div className={'em-play is-' + age} role="dialog" aria-modal="true" aria-label={story.title} data-testid="em-story" onPointerDown={wake}>
    <header><button type="button" className="em-close" aria-label="Close" onClick={onClose}><X size={24} /></button><div className="em-bar"><i style={{ width: at / all * 100 + '%' }} /></div></header>
    <div className={'em-stage' + (at < story.scenes.length ? '' : ' is-solo is-games')}>{over ? <section className="em-panel"><Say face={wellDone}><h2 className="is-big">The end!</h2><p>Now tell the story to someone in your own words.</p></Say>
      <div className="em-after"><button type="button" className="em-main" data-testid="em-home" onClick={onClose}>Finish</button><button type="button" className="em-plain" onClick={() => setAt(0)}><RotateCcw size={19} aria-hidden="true" /> Hear it again</button></div></section>
      : order ? <Order scenes={story.scenes} onNext={next} /> : at < story.scenes.length ? <Scene key={at} s={story.scenes[at]} onNext={next} /> : <Ask key={at} q={story.asks[at - story.scenes.length - 1]} onNext={next} />}</div>
  </div>;
}
