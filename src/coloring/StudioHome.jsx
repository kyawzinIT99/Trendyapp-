import { useEffect, useState } from 'react';
import {
  ArrowRight, BookOpen, BookPlus, CakeSlice, Check, Download, Globe, Languages,
  Menu, MessageCircle, Palette, Paintbrush, Pencil, ShoppingBag, X,
} from 'lucide-react';
import { PICTURES, THEMES, toMyanmarDigits } from './catalog.js';
import { gifts, storyPath, sources } from '../gift/offers.js';
import { isPictureFree, isStoryFree, useClubAccess } from '../services/clubAccess.js';
import PaidPacksSection from './PaidPacksSection.jsx';
import LiveStoryBuddy from './LiveStoryBuddy.jsx';
import BedtimeStoryPlayer from './BedtimeStoryPlayer.jsx';
import InAppBrowserBanner from '../components/InAppBrowserBanner.jsx';
import './studio-home.css';

const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'my' ? 'my' : 'en';
const my = lang === 'my';
const via = sources.includes(params.get('via')) ? params.get('via') : 'other';
const book = './?book=1&lang=' + lang;
const paint = './?paint=1&lang=' + lang + '&theme=all-pictures';
const featured = ['future-hover-board', 'future-robo-puppy', 'char-pocket-fox', 'ocean-turtle', 'char-mecha-robot', 'cozy-boba-panda'];
const day = () => new Date().toISOString().slice(0, 10);
const pending = new Set();

function counted(key) {
  try { return localStorage.getItem('trendy:studio:' + key) === day(); }
  catch { return false; }
}

async function record(action, key = action) {
  if (location.hostname !== 'trendyshop.app' || pending.has(key)) return false;
  if (key !== 'vote' && (navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl)) return false;
  if (counted(key)) return true;
  pending.add(key);
  try {
    const response = await fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-actions', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      body: new URLSearchParams({ action, channel: via }), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok || !(await response.json()).ok) return false;
    try { localStorage.setItem('trendy:studio:' + key, day()); }
    catch { /* Storage can be unavailable in private windows. */ }
    return true;
  } catch { return false; }
  finally { pending.delete(key); }
}

function ParentQuestion() {
  const [status, setStatus] = useState(() => counted('vote') ? 'sent' : '');
  async function respond(value) {
    setStatus('sending');
    setStatus(await record(value, 'vote') ? 'sent' : 'error');
  }
  return <section id="parents" className="studio-parents">
    <div>
      <strong><MessageCircle size={18} />{my ? 'မိဘနှင့် ဆရာ၊ ဆရာမများအတွက်' : 'For parents and teachers'}</strong>
      <h2>{my ? '၃၆ မျက်နှာ A4/A5 Bold & Easy စာအုပ်ကို A$1.99 နဲ့ ဝယ်ချင်ပါသလား။' : 'Would you pay A$1.99 for a 36-page A4/A5 Bold & Easy book?'}</h2>
      <small>{my ? 'ဆန္ဒအလျောက် ဖြေဆိုနိုင်ပါတယ်။ ငွေမကောက်ပါ။' : 'Optional poll. No order or charge.'}</small>
    </div>
    <div aria-live="polite">
      {status === 'sent' ? <strong><Check size={18} />{my ? 'ကျေးဇူးတင်ပါတယ်။' : 'Thanks for your feedback.'}</strong> :
        <div className="studio-votes">
          {[['yes', 'Yes', 'ဝယ်မယ်'], ['maybe', 'Maybe', 'စဉ်းစားမယ်'], ['no', 'No', 'မဝယ်ပါ']].map(([value, en, mm]) =>
            <button type="button" key={value} disabled={status === 'sending'} onClick={() => respond(value)}>{my ? mm : en}</button>)}
        </div>}
      {status === 'error' && <small role="alert">{my ? 'ပြန်စမ်းပါ။' : 'Response not confirmed. Please retry.'}</small>}
    </div>
  </section>;
}

export default function StudioHome() {
  const { isClub } = useClubAccess();
  const [expanded, setExpanded] = useState(false);
  const [requested, setRequested] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookFilter, setBookFilter] = useState('all'); // all | free | vip | ai
  const [aiStoryIds, setAiStoryIds] = useState([]);
  const pics = expanded ? PICTURES : featured.map(id => PICTURES.find(p => p.artId === id));
  const other = new URLSearchParams({ lang: my ? 'en' : 'my' });
  if (via !== 'other') other.set('via', via);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  useEffect(() => {
    fetch('/bedtime-audio/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.stories) setAiStoryIds(Object.keys(data.stories));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const filteredBooks = gifts.filter((gift) => {
    if (bookFilter === 'free') return isStoryFree(gift.id);
    if (bookFilter === 'vip') return !isStoryFree(gift.id);
    if (bookFilter === 'ai') return aiStoryIds.includes(gift.id);
    return true;
  });
  const freeCount = gifts.filter((g) => isStoryFree(g.id)).length;
  const vipCount = gifts.length - freeCount;

  return <div className="studio-home" lang={lang} onClick={event => {
    const action = event.target.closest('a')?.dataset.activity;
    if (action && event.isTrusted) void record(action);
  }}>
    <InAppBrowserBanner lang={lang} />
    <header className="studio-top">
      <div className="studio-width">
        <a className="studio-brand" href={my ? './?lang=my' : './'}><Palette size={28} strokeWidth={2.4} />Trendy</a>
        <div className="studio-links">
          <a
            className="studio-vip-nav"
            data-testid="header-vip-btn"
            href="#packs"
            onClick={() => window.dispatchEvent(new Event('trendy-open-unlock'))}
          >
            {isClub ? '🌟 VIP' : (my ? '🔑 VIP ကုဒ်' : '🔑 VIP')}
          </a>
          <button
            type="button"
            className="studio-burger-btn"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="studio-burger-drawer"
            onClick={() => setMenuOpen((v) => !v)}
            data-testid="studio-burger-btn"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
            <span>{my ? 'မီနူး' : 'Menu'}</span>
          </button>
        </div>
      </div>
    </header>
    {menuOpen && (
      <div
        className="studio-drawer-backdrop"
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
    )}
    <aside
      id="studio-burger-drawer"
      className={`studio-drawer ${menuOpen ? 'is-open' : ''}`}
      aria-label="Studio navigation"
      aria-hidden={!menuOpen}
    >
      <div className="studio-drawer-head">
        <strong className="studio-drawer-brand"><Palette size={22} />Trendy Studio</strong>
        <button type="button" className="studio-drawer-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>
      <nav className="studio-drawer-nav" aria-label="Studio">
        <a href={paint} data-activity="paint" onClick={() => setMenuOpen(false)}>
          <Paintbrush />
          <span><strong>{my ? 'ဆေးခြယ်မယ်' : 'Paint Live'}</strong><small>{my ? 'ပုံ ၇၉ ပုံ · မျဉ်းအတွင်းခြယ်' : '79 pictures · Inside-Lines'}</small></span>
        </a>
        <a href={'./?draw=1&lang=' + lang} data-activity="paint" onClick={() => setMenuOpen(false)}>
          <Pencil />
          <span><strong>{my ? 'ခြစ်ဆွဲခန်း' : 'Draw & Scratch'}</strong><small>{my ? 'စုတ်တံ ၅ မျိုး · အချက်အလက် ၅ ခု' : '5 brushes · Rainbow foil'}</small></span>
        </a>
        <a href="#books" onClick={() => setMenuOpen(false)}>
          <BookOpen />
          <span><strong>{my ? 'ပုံပြင်များ' : 'Storybooks'}</strong><small>{my ? 'ပုံပြင် ၃၀ · အိပ်ရာဝင်ဗီဒီယို' : '30 books · Bedtime Cinema'}</small></span>
        </a>
        <a href={book} data-activity="book" onClick={() => setMenuOpen(false)}>
          <BookPlus />
          <span><strong>{my ? 'စာအုပ်ဖန်တီးမယ်' : 'Create a Book'}</strong><small>{my ? 'ကိုယ်ပိုင်စာအုပ် ဖန်တီးရန်' : 'Custom printable PDF'}</small></span>
        </a>
        <a href="../birthday/" data-activity="birthday" onClick={() => setMenuOpen(false)}>
          <CakeSlice />
          <span><strong>{my ? 'မွေးနေ့ကတ်' : 'Birthday Studio'}</strong><small>{my ? 'ဗီဒီယိုနှင့် ကတ်ဒီဇိုင်း' : 'Cards & video wishes'}</small></span>
        </a>
        <a href="../translate/" onClick={() => setMenuOpen(false)}>
          <Globe />
          <span><strong>{my ? 'တိုက်ရိုက်ဘာသာပြန် AI' : 'Live Translate AI'}</strong><small>{my ? 'ဘာသာ ၇၄ မျိုး · TRANS- ကုဒ်' : '74 languages · Voice & subtitles'}</small></span>
        </a>
      </nav>
      <div className="studio-drawer-foot">
        <a
          className="studio-drawer-vip"
          href="#packs"
          onClick={() => {
            setMenuOpen(false);
            window.dispatchEvent(new Event('trendy-open-unlock'));
          }}
        >
          {isClub ? '🌟 Club VIP Active' : (my ? '🔑 VIP ကုဒ်ထည့်မယ်' : '🔑 Unlock All VIP')}
        </a>
        <div className="studio-drawer-utils">
          <a href={'./?' + other} lang={my ? 'en' : 'my'} onClick={() => setMenuOpen(false)}>
            <Languages />{my ? 'English' : 'မြန်မာ'}
          </a>
          <a href="../" onClick={() => setMenuOpen(false)}>
            <ShoppingBag />{my ? 'Trendy ဆိုင်' : 'Trendy Shop'}
          </a>
        </div>
      </div>
    </aside>
    <main className="studio-width">
      <section className="studio-banner">
        <div className="studio-intro">
          <h1>{my ? 'ဆေးရောင်ခြယ်ခန်း' : 'Coloring Studio'}</h1>
          <p>{my ? `ပုံ ${toMyanmarDigits(PICTURES.length)} · အရောင် ၈၀ ရောင် · နှစ်ဘာသာ ပုံပြင် ${toMyanmarDigits(gifts.length)} ပုဒ်` :
            `${PICTURES.length} pictures, 80 colours and ${gifts.length} stories in English and Burmese.`}</p>
          <div className="studio-actions">
            <a href={paint} data-activity="paint"><Paintbrush />{my ? 'ဆေးခြယ်မယ်' : 'Start Painting'}</a>
            <a href="/five-colouring-adventures.pdf" download data-activity="pdf" onClick={() => setRequested(true)}>
              <Download />{my ? 'အခမဲ့ PDF · ၅၆ မျက်နှာ' : 'Free 56-page PDF'}
            </a>
          </div>
          <small>{my
            ? 'အခမဲ့ A4 · အိမ်သုံးအတွက်သာ · ဆိုင်/ပြန်ရောင်းလိုပါက လိုင်စင်မှာယူနိုင်ပါသည်'
            : 'Free A4 PDF · Personal home use · Shop & seller packs available'}</small>
        </div>
      </section>
      <div className="studio-shop-banner" role="region" aria-label="Print-ready packs for shops and sellers">
        <div>
          <strong>{my
            ? '🖨️ ဆိုင်ဖွင့်ရန် / ပြန်ရောင်းချရန် Print-Ready ပုံများ'
            : '🖨️ Own a shop or print business? Ready-to-Sell Print Packs'}</strong>
          <small>{my
            ? 'Canva / edit လုပ်စရာမလိုဘဲ တိုက်ရိုက် print ထုတ်ရောင်းနိုင်တဲ့ အရည်အသွေးမြင့် PDF / PNG စာအုပ်များ မှာယူနိုင်ပါသည်။'
            : 'No editing needed — high-resolution printable PDF/PNG bundles licensed for stationery shops, teachers & resellers.'}</small>
        </div>
        <div className="studio-shop-banner-actions">
          <a href="#print-packs" className="is-primary">{my ? 'Paid Packs ကြည့်မယ်' : 'View Paid Packs'}</a>
          <a href="https://wa.me/66825674570?text=Hi%20Trendy%2C%20I%20want%20Print-Ready%20Shop%20%26%20Seller%20Packs%20license" target="_blank" rel="noreferrer">
            {my ? 'ဆိုင်လိုင်စင် မေးမယ်' : 'Shop License'}
          </a>
        </div>
      </div>
      {requested && (
        <div className="studio-post-download" role="region" aria-label="Paid printable PDF options" data-testid="post-download-upsell">
          <div>
            <strong>
              {my
                ? '✅ အခမဲ့ PDF ဒေါင်းလုဒ် စတင်နေပါပြီ — နောက်ထပ် Paid စာအုပ်များ လိုအပ်ပါသလား?'
                : '✅ Free PDF started! Ready for more print-ready books & shop licenses?'}
            </strong>
            <small>
              {my
                ? 'ရောင်စုံမျက်နှာဖုံး + အဖြူအမည်းအတွင်း A4/A5 (No trim · Edit မလို) Paid စာအုပ်များနှင့် ဆိုင်သုံး လိုင်စင်များကို တိုက်ရိုက်ကြည့်ရှုမှာယူနိုင်ပါသည်။'
                : 'Check out our Cozy & Cute Bold & Easy Pack (36p), Zero-Trim A4/A5 Marker-Safe PDFs & Commercial Shop License (109p) — no Canva needed.'}
            </small>
          </div>
          <div className="studio-post-download-actions">
            <a href="#print-packs" className="is-primary">
              {my ? 'Paid PDF စာအုပ်များ ကြည့်မယ်' : 'View Paid Print Books'} <ArrowRight />
            </a>
            <a href={book} data-activity="book">
              {my ? 'A4/A5 စိတ်ကြိုက်စာအုပ် လုပ်မယ်' : 'Create A4/A5 Book'}
            </a>
            <a
              href="https://wa.me/66825674570?text=Hi%20Trendy%2C%20I%20downloaded%20the%20free%20PDF%20and%20want%20Paid%20Print-Ready%20Books"
              target="_blank"
              rel="noreferrer"
            >
              {my ? 'WhatsApp မှာယူမယ်' : 'Buy on WhatsApp'}
            </a>
          </div>
        </div>
      )}
      <section id="books" className="studio-section">
        <div className="studio-section-title">
          <h2>{my ? 'ပုံပြင်စာအုပ်များ' : 'Storybooks'}</h2>
          <a href={book} data-activity="book"><BookPlus />{my ? 'စာအုပ်ဖန်တီးမယ်' : 'Create your book'}</a>
        </div>
        <BedtimeStoryPlayer lang={lang} />
        <details className="studio-buddy-accordion">
          <summary>
            <span>{my ? '🎙️ AI အသံဖြင့် ပုံပြင်အတူပြောမယ် (ရွေးချယ်စရာ)' : '🎙️ Live AI Voice Story Buddy (Optional Q&A)'}</span>
          </summary>
          <LiveStoryBuddy lang={lang} />
        </details>
        <div className="studio-book-filters" role="tablist" aria-label="Filter storybooks">
          <button type="button" role="tab" aria-selected={bookFilter === 'all'} onClick={() => setBookFilter('all')}>
            {my ? `အားလုံး (${toMyanmarDigits(gifts.length)})` : `All (${gifts.length})`}
          </button>
          <button type="button" role="tab" aria-selected={bookFilter === 'free'} onClick={() => setBookFilter('free')}>
            {my ? `အခမဲ့ (${toMyanmarDigits(freeCount)})` : `Free (${freeCount})`}
          </button>
          <button type="button" role="tab" aria-selected={bookFilter === 'vip'} onClick={() => setBookFilter('vip')}>
            {my ? `VIP (${toMyanmarDigits(vipCount)})` : `VIP (${vipCount})`}
          </button>
          {aiStoryIds.length > 0 && (
            <button type="button" role="tab" aria-selected={bookFilter === 'ai'} onClick={() => setBookFilter('ai')}>
              {my ? `✨ AI အသံ (${toMyanmarDigits(aiStoryIds.length)})` : `✨ AI Voice (${aiStoryIds.length})`}
            </button>
          )}
        </div>
        <div className="studio-books">
          {filteredBooks.map((gift, index) => {
            const theme = THEMES.find(t => t.id === 'story-' + gift.id);
            const free = isStoryFree(gift.id);
            const hasAi = aiStoryIds.includes(gift.id);
            return <a key={gift.id} className="studio-book-card" href={storyPath(gift, lang) + '?via=story'} data-activity="read">
              <div className="studio-book-thumb">
                <img src={'/story-thumbs/' + gift.id + '.webp'} alt="" width="480" height="340"
                  loading={index < 6 ? 'eager' : 'lazy'} decoding="async" />
                {!free && !isClub && <span className="studio-tier-vip">VIP</span>}
                {free && <span className="studio-tier-free">FREE</span>}
                {hasAi && <span className="studio-tier-ai">✨ AI Voice</span>}
              </div>
              <div className="studio-book-meta">
                <strong>{theme.label[lang]}<ArrowRight /></strong>
                <small lang={my ? 'en' : 'my'}>{theme.label[my ? 'en' : 'my']}</small>
              </div>
            </a>;
          })}
        </div>
      </section>
      <section className="studio-section" id="pictures">
        <div className="studio-section-title">
          <h2>{my ? 'ဆေးခြယ်မယ့်ပုံ ရွေးပါ' : 'Pick a picture to paint'}</h2>
          <button type="button" aria-expanded={expanded} aria-controls="picture-list" onClick={() => setExpanded(!expanded)}>
            {expanded ? (my ? 'အနည်းငယ်သာ' : 'Show fewer') : (my ? 'အားလုံးကြည့်ရန်' : 'View all ' + PICTURES.length)}<ArrowRight />
          </button>
        </div>
        <div id="picture-list" className="studio-pictures">
          {pics.map(pic => {
            const locked = !isClub && !isPictureFree(pic.artId);
            return <a key={pic.artId} data-activity="paint" href={paint + '&scene=' + (PICTURES.indexOf(pic) + 1)}>
              <img loading="lazy" src={'/coloring-art/thumbs/' + pic.artId + '.webp'} alt="" width="160" height="160" />
              {locked && <span className="studio-pic-vip">VIP</span>}
              {pic[lang]}
            </a>;
          })}
        </div>
      </section>
      <PaidPacksSection lang={lang} />
      <ParentQuestion />
      <footer>
        <a data-activity="follow" href="https://www.facebook.com/1733566293589061" target="_blank" rel="noreferrer">
          {my ? 'မိဘများအတွက် · Facebook' : 'Parents: follow itsolutions.mm on Facebook'} <ArrowRight />
        </a>
        {' · '}
        <a href="https://wa.me/66825674570" target="_blank" rel="noreferrer">
          {my ? '💬 WhatsApp Business' : 'WhatsApp Business'}
        </a>
        {' · '}
        <a href="/privacy/">{my ? 'လုံခြုံရေးနှင့် စည်းကမ်းချက်များ' : 'Privacy, Terms & Kid-Safety'}</a>
      </footer>
    </main>
  </div>;
}
