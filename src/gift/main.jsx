import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, BookOpen, Check, Copy, Download, Paintbrush, Send, Share2 } from 'lucide-react';
import { buildModel, presetText, PRESET_GREETINGS, STAGE, validateInput } from '../birthday/template.js';
import { resolveStyle, hashSeed } from '../birthday/themes.js';
import { computeLayout, drawFrame, loadFonts, PNG_TIME } from '../birthday/renderer.js';
import { THEMES, validateColoringInput } from '../coloring/catalog.js';
import { loadColoringFonts } from '../coloring/pageRenderer.js';
import { pictureCard } from '../coloring/painted.js';
import { gifts, giftLink, publicLink, sources, storyPath, telegramLink } from './offers.js';
import { saveBlobFile } from '../services/nativeDownload.js';
import { tally, tallyOnce } from '../report.js';
import { submitStudioFeedback } from '../coloring/paidPacks.js';
import './gift.css';

const query = new URLSearchParams(location.search);
const initialGift = gifts.find((g) => g.id === query.get('theme')) || gifts[0];
const source = sources.includes(query.get('via')) ? query.get('via') : 'unknown';

function ParentFeedback({ gift, edition, my }) {
  const [status, setStatus] = useState('');
  const isNative = import.meta.env.VITE_MOBILE_APP === '1';
  const choices = isNative
    ? [['Yes', 'လိုချင်တယ်'], ['Maybe', 'စဉ်းစားမယ်'], ['No', 'မလိုသေးပါ']]
    : [['Yes', 'ဝယ်မယ်'], ['Maybe', 'စဉ်းစားမယ်'], ['No', 'မဝယ်ပါ']];
  async function vote(answer) {
    setStatus('sending');
    try {
      const rating = answer === 'Yes' ? 5 : answer === 'Maybe' ? 3 : 1;
      await submitStudioFeedback({
        serviceType: 'story_books',
        rating,
        displayName: 'Gift Poll',
        comment: `Trendy gift / ${gift.id} / ${edition} / new themed pack (${isNative ? 'free launch' : 'AUD 0.99'}) / ${answer} / via ${source}`,
        lang: my ? 'my' : 'en',
      });
      setStatus('sent');
    } catch {
      setStatus('unconfirmed');
    }
  }
  return <section className="poll" aria-live="polite">
    {status === 'sent' ? <p>{my ? 'ကျေးဇူးတင်ပါတယ်။ အကြံပြုချက် ရရှိပါပြီ။' : 'Thanks! Your feedback was received.'}</p> : <>
      <p>{isNative
        ? (my ? 'မိဘများအတွက် · ဒီလို ပုံပြင်စာအုပ်အသစ်တွေ ထပ်လိုချင်ပါသလား။' : 'Parents: would you like more themed story packs like this?')
        : (my ? 'မိဘများအတွက် · ပုံအသစ်တစ်စုံကို A$0.99 နဲ့ ဝယ်မလား။' : 'Parents: would you pay A$0.99 for a new themed pack?')}</p>
      <small>{my ? 'ဆန္ဒအလျောက်သာ ဖြေဆိုရန်။ ငွေမကောက်ပါ။' : 'Optional feedback to Trendy. No purchase or charge.'}</small>
      <div className="votes">{choices.map(([en, mm]) =>
        <button key={en} disabled={status === 'sending'} onClick={() => vote(en)}>{my ? mm : en}</button>)}</div>
      {status === 'unconfirmed' && <small role="alert">{my ? 'အတည်ပြုချက် မရပါ။ ပြန်စမ်းပါ။' : 'Could not send feedback. Please try again.'}</small>}
    </>}
  </section>;
}

function Gift() {
  const [gift, setGift] = useState(initialGift);
  const [edition, setEdition] = useState(['quick', 'all'].includes(query.get('book')) ? query.get('book') : 'story');
  const [lang, setLang] = useState(query.get('lang') === 'my' ? 'my' : 'en');
  const [name, setName] = useState('');
  const [wish, setWish] = useState('');
  const [downloaded, setDownloaded] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fits, setFits] = useState(true);
  const card = useRef(null);
  const my = lang === 'my';
  const books = [
    ['quick', gift.theme, my ? 'အတို' : 'Quick gift'],
    ['story', 'story-' + gift.id, my ? 'ပုံပြင်' : 'Storybook'],
    ['all', 'all-pictures', my ? 'ပုံအားလုံး' : 'Full library'],
  ].map(([id, themeId, title]) => ({ id, title, theme: THEMES.find((t) => t.id === themeId) }));
  const theme = books.find((b) => b.id === edition).theme;
  const wishIndex = { stars: 0, sea: 2, cake: 4, rain: 1, valley: 3 }[gift.id]
    ?? (Math.max(0, gifts.indexOf(gift)) % PRESET_GREETINGS.length);
  const defaultWish = presetText(PRESET_GREETINGS[wishIndex], lang);
  const share = (channel) => publicLink(gift, lang, edition, channel);
  const book = validateColoringInput({ name, language: lang, themeId: theme.id, paperSize: 'a4' });
  const valid = book.ok && fits;
  const retry = my ? 'မအောင်မြင်ပါ။ ပြန်လည်ကြိုးစားပါ။' : 'Could not prepare your gift. Please retry.';

  useEffect(() => { tallyOnce('bday.open'); }, []);
  useEffect(() => {
    let done = false;
    const finish = () => { if (!done) { done = true; setReady(true); } };
    // Don't block card preview on heavy PDF coloring fonts; warm them in background.
    loadFonts().then(finish).catch(() => {
      setError('Font download slow — showing quick preview.');
      finish();
    });
    const fallbackTimer = setTimeout(finish, 3500);
    loadColoringFonts().catch(() => {});
    return () => { done = true; clearTimeout(fallbackTimer); };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    setCopied(false);
    history.replaceState(null, '', giftLink(gift, lang, location.origin, edition, source));
  }, [gift, lang, edition]);

  useLayoutEffect(() => {
    if (!ready) return;
    const model = validateInput({
      name: book.value?.name || (my ? 'မေ' : 'Mia'),
      templateId: gift.scene, language: lang, greeting: wish.trim() || defaultWish,
    });
    if (!model.ok) { setFits(false); return; }
    const style = resolveStyle({ sceneId: gift.scene, paletteId: 'auto', frameId: 'classic' });
    const ctx = card.current.getContext('2d', { alpha: false });
    const layout = computeLayout(ctx, { ...buildModel(model.value), footer: '' }, style, false);
    setFits(!layout.issues.some((issue) => issue.startsWith('hold')));
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    drawFrame(ctx, PNG_TIME, layout, { style, seed: hashSeed(gift.scene + model.value.name) });
  }, [ready, book.value?.name, gift, lang, my, wish, defaultWish]);

  async function download(asPdf) {
    if (!valid || busy || !ready) return;
    setBusy(true);
    setProgress(0);
    setError('');
    try {
      const png = await new Promise((resolve) => card.current.toBlob(resolve, 'image/png'));
      if (!png) throw new Error();
      let blob = png;
      if (asPdf) {
        await loadColoringFonts().catch(() => {});
        const { exportColoringPdf } = await import('../coloring/pdfExporter.js');
        const result = await exportColoringPdf(book.value, { birthdayCard: png, onProgress: setProgress });
        blob = result.blob;
      }
      const filename = 'trendy-' + gift.id + (asPdf ? '-' + edition + '.pdf' : '-card.png');
      const saved = await saveBlobFile(blob, filename);
      if (!saved?.ok && !saved?.cancelled) throw new Error(saved?.error || 'Save failed');
      if (saved?.ok) tally('bday.save');
      if (saved?.ok) setDownloaded({ gift, edition: asPdf ? edition : 'card' });
    } catch { setError(retry); }
    finally { setBusy(false); }
  }

  return <>
    <header>
      <a href={import.meta.env.VITE_MOBILE_APP === '1' ? '../coloring/index.html' : '../'}><ArrowLeft size={18} /> Trendy</a>
      <div className="lang">
        {['en', 'my'].map((id) => <button key={id} disabled={busy} aria-pressed={lang === id}
          onClick={() => setLang(id)}>{id === 'my' ? 'မြန်မာ' : 'English'}</button>)}
      </div>
    </header>
    <main>
      <section className="paper">
        <canvas ref={card} width={STAGE.width * 2} height={STAGE.height * 2} aria-label="Birthday card" />
        {!ready && <span role="status">{error || 'Loading…'}</span>}
      </section>
      <section className="controls">
        <strong>{my ? 'အခမဲ့' : 'Free birthday gift'}</strong>
        <h1>{my ? 'မွေးနေ့ကတ်နဲ့ ဆေးရောင်ခြယ်စာအုပ်' : 'Birthday card & coloring book'}</h1>
        <div className="themes" role="group" aria-label="Choose birthday theme">
          {gifts.map((g, i) => <button key={g.id} disabled={busy} aria-pressed={g === gift}
            onClick={() => { setGift(g); setError(''); }}>
            <img src={pictureCard(g.art)} alt="" loading={i < 8 ? 'eager' : 'lazy'} decoding="async" />
            <span>{g[lang]}</span>
          </button>)}
        </div>
        <div className="editions" role="group" aria-label="Book size">
          {books.map((b) => <button key={b.id} disabled={busy} aria-pressed={edition === b.id}
            onClick={() => setEdition(b.id)}>
            {b.title}<small>{b.theme.pages.length + 3} {my ? 'မျက်နှာ' : 'pages'}</small>
          </button>)}
        </div>
        <div className="book-name">{theme.label[lang]} · {theme.pages.length} {my ? 'ပုံ' : 'illustrations'}
          {edition === 'story' && <a href={storyPath(gift, lang)} target={import.meta.env.VITE_MOBILE_APP === '1' ? undefined : '_blank'} rel="noreferrer">
            <BookOpen size={16} />{my ? 'ဖတ်မယ်' : 'Read story'}
          </a>}
        </div>
        <label>{my ? 'နာမည်' : 'First name or nickname'}
          <input autoComplete="off" maxLength={160} disabled={busy} value={name} placeholder={my ? 'ဥပမာ မေ' : 'e.g. Mia'}
            onChange={(e) => { setName(e.target.value); setError(''); }} />
        </label>
        <label>{my ? 'မွေးနေ့ဆုတောင်း' : 'Birthday wish'}
          <textarea rows="2" maxLength={150} disabled={busy} placeholder={defaultWish}
            value={wish} onChange={(e) => setWish(e.target.value)} />
        </label>
        {((name.trim() && !book.ok) || !fits) && <small role="alert">{my ? 'နာမည် သို့မဟုတ် ဆုတောင်းစာကို တိုပေးပါ' : 'Shorten the name or wish. Use up to four lines.'}</small>}
        {!name.trim() && <small>{my ? 'သိမ်းရန် အပေါ်တွင် နာမည် ရိုက်ပါ။' : 'Type a name above, then you can save.'}</small>}
        <button className="primary" disabled={!ready || !valid || busy} onClick={() => download(true)}>
          <Download size={18} /> {busy ? Math.round(progress * 100) + '%' : my ? 'လက်ဆောင် PDF ရယူရန်' : 'Download gift PDF'} · {theme.pages.length + 3} {my ? 'မျက်နှာ' : 'pages'}
        </button>
        <div className="secondary">
          <button disabled={!ready || !valid || busy} onClick={() => download(false)}><Download size={16} />{my ? 'ကတ် PNG' : 'Card PNG'}</button>
          <a href={(import.meta.env.VITE_MOBILE_APP === '1' ? '../coloring/index.html' : '../coloring/') + '?paint=1&theme=' + theme.id + '&lang=' + lang}><Paintbrush size={16} />{my ? 'ဆေးခြယ်မယ်' : 'Paint live'}</a>
        </div>
        {error && <small role="alert">{error}</small>}
        {downloaded?.gift === gift && <ParentFeedback key={gift.id + downloaded.edition} my={my} gift={gift} edition={downloaded.edition} />}
        <footer>
          <p>{my ? 'နာမည်နဲ့ ဆုတောင်းစာကို လင့်ခ်မှာ မထည့်ပါ။' : 'Shared links exclude the name and birthday wish.'}</p>
          <div>
            {import.meta.env.VITE_MOBILE_APP !== '1' && (
              <a href={telegramLink(share('telegram'), lang)} target="_blank" rel="noreferrer"><Send size={16} />Telegram</a>
            )}
            {navigator.share && <button onClick={async () => {
              try { await navigator.share({ title: theme.label[lang], url: share('share') }); tally('bday.save'); }
              catch (err) { if (err.name !== 'AbortError') window.prompt('Copy link', share('copy')); }
            }}><Share2 size={16} />{my ? 'မျှဝေမယ်' : 'Share'}</button>}
            <button onClick={async () => {
              try { await navigator.clipboard.writeText(share('copy')); tally('bday.save'); setCopied(true); }
              catch { window.prompt('Copy link', share('copy')); }
            }}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? (my ? 'ကူးပြီးပြီ' : 'Copied') : (my ? 'လင့်ခ်ကူးရန်' : 'Copy link')}</button>
          </div>
        </footer>
      </section>
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<Gift />);
