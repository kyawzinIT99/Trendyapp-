import { pictureCard } from './painted.js';
import { useEffect, useState } from 'react';
import {
  ArrowRight, BookOpen, BookPlus, CakeSlice, Download, Eye, Film, Globe, Languages,
  Menu, Palette, Paintbrush, Pencil, Send, ShoppingBag, X,
} from 'lucide-react';
import { PICTURES, THEMES, toMyanmarDigits } from './catalog.js';
import { gifts, storyPath, sources } from '../gift/offers.js';
import { isPictureFree, isStoryFree, useClubAccess } from '../services/clubAccess.js';
import PaidPacksSection from './PaidPacksSection.jsx';
import { TELEGRAM_SHOP_URL } from './paidPacks.js';
import BookPreviewModal from './BookPreviewModal.jsx';
import AppBookShelf from './AppBookShelf.jsx';
import VideoJoinerModal from '../video/VideoJoinerModal.jsx';
import { computeBadges, listPaintedGallery, readArtistProgress } from './artistProgress.js';
import './art-joy.css';
import LiveStoryBuddy from './LiveStoryBuddy.jsx';
import BedtimeStoryPlayer from './BedtimeStoryPlayer.jsx';
import InAppBrowserBanner from '../components/InAppBrowserBanner.jsx';
import MobileTabBar from '../components/MobileTabBar.jsx';
import StudioLangPicker from '../components/StudioLangPicker.jsx';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { openNativeTranslateWeb, saveUrlFile } from '../services/nativeDownload.js';
import { readSavedTranslateCode } from '../translate/translateApi.js';
import './studio-home.css';

const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'my' ? 'my' : 'en';
const my = lang === 'my';
const via = sources.includes(params.get('via')) ? params.get('via') : 'other';
const isNativeMobile = import.meta.env.VITE_MOBILE_APP === '1';
const storiesView = isNativeMobile && params.get('view') === 'stories';
const pageFile = isNativeMobile ? './index.html' : './';
const featured = ['char-chill-capybara', 'town-bakery', 'cafe-books', 'char-bubble-axolotl', 'cafe-teapot', 'char-skate-shiba'];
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


const FREE_PDF_LIBRARY = [
  {
    id: 'cozy-cute-a5',
    href: '/books/cozy-cute-a5.pdf',
    file: 'cozy-cute-a5.pdf',
    thumb: '/cover-boba.jpg',
    en: 'Cozy & Cute Bold & Easy',
    my: 'ချစ်စရာ Cozy & Cute',
    meta: 'A5 · 16p · 12 art + Award',
    badge: 'NEW A5',
    specs: ['True A5 (148 × 210 mm)', '16 pages', '12 coloring sheets', 'Full-color cover'],
    note: 'Crisp vector borders and lossless line art ready for home or pocket printing.',
    pages: [
      { src: '/previews/cozy-cute-a5-1.webp', label: 'Cover' },
      { src: '/previews/cozy-cute-a5-2.webp', label: 'This Book Belongs To' },
      { src: '/previews/cozy-cute-a5-3.webp', label: 'Interior Page' },
      { src: '/previews/cozy-cute-a5-4.webp', label: 'Coloring Plate' },
      { src: '/previews/cozy-cute-a5-5.webp', label: 'Final / Award Page' },
    ],
  },
  {
    id: 'future-heroes-a5',
    href: '/books/future-heroes-a5.pdf',
    file: 'future-heroes-a5.pdf',
    thumb: '/cover-cyber.jpg',
    en: 'Future Worlds & Heroes',
    my: 'အနာဂတ်နှင့် သူရဲကောင်း',
    meta: 'A5 · 16p · 12 art + Award',
    badge: 'NEW A5',
    specs: ['True A5 (148 × 210 mm)', '16 pages', '12 coloring sheets', 'Full-color cover'],
    note: 'Sci-fi heroes, cozy robots, ownership page, swatch test, and completion award.',
    pages: [
      { src: '/previews/future-heroes-a5-1.webp', label: 'Cover' },
      { src: '/previews/future-heroes-a5-2.webp', label: 'This Book Belongs To' },
      { src: '/previews/future-heroes-a5-3.webp', label: 'Interior Page' },
      { src: '/previews/future-heroes-a5-4.webp', label: 'Coloring Plate' },
      { src: '/previews/future-heroes-a5-5.webp', label: 'Final / Award Page' },
    ],
  },
  {
    id: 'marker-color-test-a4',
    href: '/books/marker-color-test-a4.pdf',
    file: 'marker-color-test-a4.pdf',
    thumb: '/cover-sneaker.jpg',
    en: 'Marker & Color Test Pack',
    my: 'အရောင်စမ်းသပ် စာအုပ်',
    meta: 'A4 · 12p · 8 sheets + drills',
    badge: 'NEW A4',
    specs: ['A4 (210 × 297 mm)', '12 pages', 'Swatch + blending drills', 'Full-color cover'],
    note: 'Test markers, pencils, and blending before coloring your main book.',
    pages: [
      { src: '/previews/marker-color-test-a4-1.webp', label: 'Cover' },
      { src: '/previews/marker-color-test-a4-2.webp', label: 'Swatch & Test Page' },
      { src: '/previews/marker-color-test-a4-3.webp', label: 'Blending Practice' },
      { src: '/previews/marker-color-test-a4-4.webp', label: 'Bonus Test Sheet' },
    ],
  },
  {
    id: 'lantern-valley',
    href: '/lantern-valley-en-my.pdf',
    file: 'lantern-valley-en-my.pdf',
    thumb: '/story-thumbs/valley.webp',
    en: 'The Lantern Valley',
    my: 'မီးပုံးတောင်ကြား (EN+MY)',
    meta: 'A4 · 12p · Story + Art',
    badge: 'FREE',
    specs: ['A4 (210 × 297 mm)', '12 pages', 'Bilingual EN + MY', 'Story + Coloring'],
    note: 'Illustrated bilingual story with coloring scenes for home reading.',
    pages: [
      { src: '/previews/lantern-valley-1.webp', label: 'Cover' },
      { src: '/previews/lantern-valley-2.webp', label: 'Page 2' },
      { src: '/previews/lantern-valley-3.webp', label: 'Page 5' },
    ],
  },
  {
    id: 'colour-together-en',
    href: '/colour-together-en.pdf',
    file: 'colour-together-en.pdf',
    thumb: '/cover-skycafe.jpg',
    en: 'Colour Together (EN)',
    my: 'အတူတူ ဆေးခြယ်မယ် (EN)',
    meta: 'A4 · 12p · English',
    badge: 'FREE',
    specs: ['A4 (210 × 297 mm)', '12 pages', 'English edition', 'Personal home use'],
    note: 'Family coloring edition with simple prompts for kids and parents.',
    pages: [
      { src: '/previews/colour-together-en-1.webp', label: 'Cover' },
      { src: '/previews/colour-together-en-2.webp', label: 'Page 2' },
      { src: '/previews/colour-together-en-3.webp', label: 'Page 5' },
    ],
  },
  {
    id: 'colour-together-my',
    href: '/colour-together-my.pdf',
    file: 'colour-together-my.pdf',
    thumb: '/cover-picnic.jpg',
    en: 'Colour Together (MY)',
    my: 'အတူတူ ဆေးခြယ်မယ် (MY)',
    meta: 'A4 · 12p · မြန်မာ',
    badge: 'FREE',
    specs: ['A4 (210 × 297 mm)', '12 pages', 'Myanmar edition', 'Personal home use'],
    note: 'Burmese family coloring edition designed for easy A4 home printing.',
    pages: [
      { src: '/previews/colour-together-my-1.webp', label: 'Cover' },
      { src: '/previews/colour-together-my-2.webp', label: 'Page 2' },
      { src: '/previews/colour-together-my-3.webp', label: 'Page 5' },
    ],
  },
];

export default function StudioHome() {
  const { isClub } = useClubAccess();
  const [expanded, setExpanded] = useState(false);
  const [booksExpanded, setBooksExpanded] = useState(false);
  const [requested, setRequested] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);
  const [libSavingId, setLibSavingId] = useState('');
  const [libSavedId, setLibSavedId] = useState('');
  const [previewBook, setPreviewBook] = useState(null);
  const [joinerOpen, setJoinerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookFilter, setBookFilter] = useState('all'); // all | free | vip | ai
  const [aiStoryIds, setAiStoryIds] = useState([]);
  const [uiLang, setUiLang] = useState(() => readStudioLang(lang));
  const [artistStats, setArtistStats] = useState(() => {
    const prog = readArtistProgress();
    const painted = listPaintedGallery().length;
    const badges = computeBadges(prog, painted).filter((b) => b.unlocked).length;
    return { streak: prog.streakDays, painted, badges, totalBadges: 6 };
  });
  const pics = expanded ? PICTURES : featured.map(id => PICTURES.find(p => p.artId === id));
  const other = new URLSearchParams({ lang: my ? 'en' : 'my' });
  if (storiesView) other.set('view', 'stories');
  if (via !== 'other') other.set('via', via);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const syncStats = () => {
      const prog = readArtistProgress();
      const painted = listPaintedGallery().length;
      const badges = computeBadges(prog, painted).filter((b) => b.unlocked).length;
      setArtistStats({ streak: prog.streakDays, painted, badges, totalBadges: 6 });
    };
    window.addEventListener('trendy-artist-progress', syncStats);
    return () => window.removeEventListener('trendy-artist-progress', syncStats);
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
  const displayedBooks = !storiesView && !booksExpanded && bookFilter === 'all'
    ? filteredBooks.slice(0, isNativeMobile ? 4 : 6)
    : filteredBooks;
  const freeCount = gifts.filter((g) => isStoryFree(g.id)).length;
  const vipCount = gifts.length - freeCount;

  return <div className="studio-home" lang={lang} onClick={event => {
    const action = event.target.closest('a')?.dataset.activity;
    if (action && event.isTrusted) void record(action);
  }}>
    <InAppBrowserBanner lang={lang} />
    <header className="studio-top">
      <div className="studio-width">
        <a className="studio-brand" href={pageFile + '?lang=' + uiLang}><Palette size={28} strokeWidth={2.4} />Trendy</a>
        <div className="studio-links">
          <StudioLangPicker lang={uiLang} onChange={(next) => setUiLang(next)} />
          <a
            className="studio-vip-nav"
            data-testid="header-vip-btn"
            href="#vip-unlock"
            onClick={(e) => {
              e.preventDefault();
              window.dispatchEvent(new Event('trendy-open-unlock'));
            }}
          >
            {isClub ? '🌟 VIP' : tStudio(uiLang, 'vip_btn')}
          </a>
          {!isNativeMobile && (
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
              <span>{tStudio(uiLang, 'menu_label')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
    {!isNativeMobile && menuOpen && (
      <div
        className="studio-drawer-backdrop"
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
    )}
    {!isNativeMobile && (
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
        <a href={pageFile + '?paint=1&lang=' + uiLang + '&theme=all-pictures'} data-activity="paint" onClick={() => setMenuOpen(false)}>
          <Paintbrush />
          <span><strong>{tStudio(uiLang, 'start_painting')}</strong><small>{tStudio(uiLang, 'drawer_paint_sub')}</small></span>
        </a>
        <a href={pageFile + '?draw=1&lang=' + uiLang} data-activity="paint" onClick={() => setMenuOpen(false)}>
          <Pencil />
          <span><strong>{tStudio(uiLang, 'draw_title')}</strong><small>{tStudio(uiLang, 'drawer_draw_sub')}</small></span>
        </a>
        <a href="#books" onClick={() => setMenuOpen(false)}>
          <BookOpen />
          <span><strong>{tStudio(uiLang, 'storybooks')}</strong><small>{tStudio(uiLang, 'drawer_stories_sub')}</small></span>
        </a>
        <a href={pageFile + '?book=1&lang=' + uiLang} data-activity="book" onClick={() => setMenuOpen(false)}>
          <BookPlus />
          <span><strong>{tStudio(uiLang, 'create_book')}</strong><small>{tStudio(uiLang, 'drawer_book_sub')}</small></span>
        </a>
        <a href={(isNativeMobile ? '../birthday/index.html' : '../birthday/') + '?lang=' + uiLang} data-activity="birthday" onClick={() => setMenuOpen(false)}>
          <CakeSlice />
          <span><strong>{tStudio(uiLang, 'bd_title')}</strong><small>{tStudio(uiLang, 'drawer_birthday_sub')}</small></span>
        </a>
        <a
          href="#join-videos"
          onClick={(e) => {
            e.preventDefault();
            setMenuOpen(false);
            setJoinerOpen(true);
          }}
        >
          <Film />
          <span>
            <strong>{uiLang === 'my' ? 'ဗီဒီယို ၂ ခု ဆက်မည်' : 'Join 2 Videos'}</strong>
            <small>{uiLang === 'my' ? 'မွေးနေ့ကတ် + ဗီဒီယို ၁ ဖိုင်တည်းပေါင်း' : 'Merge 2 MP4 clips on-device'}</small>
          </span>
        </a>
        <a
          href={isNativeMobile ? '../translate/index.html' : '../translate/'}
          onClick={(e) => {
            setMenuOpen(false);
            if (isNativeMobile && openNativeTranslateWeb(readSavedTranslateCode())) {
              e.preventDefault();
            }
          }}
        >
          <Globe />
          <span><strong>{tStudio(uiLang, 'drawer_translate')}</strong><small>{tStudio(uiLang, 'drawer_translate_sub')}</small></span>
        </a>
        {import.meta.env.VITE_MOBILE_APP !== '1' && (
          <a href="/">
            <ShoppingBag />
            <span><strong>{my ? 'စာအုပ်နမူနာ' : 'Book previews'}</strong><small>{tStudio(uiLang, 'drawer_buy_sub')}</small></span>
          </a>
        )}
      </nav>
      <div className="studio-drawer-foot">
        <a
          className="studio-drawer-vip"
          href="#vip-unlock"
          onClick={(e) => {
            e.preventDefault();
            setMenuOpen(false);
            window.dispatchEvent(new Event('trendy-open-unlock'));
          }}
        >
          {isClub ? tStudio(uiLang, 'vip_active_btn') : tStudio(uiLang, 'vip_unlock_btn')}
        </a>
        <div className="studio-drawer-utils">
          <a href={'./?' + other} lang={my ? 'en' : 'my'} onClick={() => setMenuOpen(false)}>
            <Languages />{my ? 'English' : 'မြန်မာ'}
          </a>
          {import.meta.env.VITE_MOBILE_APP !== '1' && (
            <a href="../" onClick={() => setMenuOpen(false)}>
              <ShoppingBag />{my ? 'Trendy ဆိုင်' : 'Trendy Shop'}
            </a>
          )}
        </div>
      </div>
    </aside>
    )}
    <main className="studio-width">
      {!storiesView && (
      <section className="studio-banner">
        <div className="studio-intro">
          <h1>{tStudio(uiLang, 'hero_title')}</h1>
          <p>{uiLang === 'my'
            ? tStudio('my', 'hero_sub', { pics: toMyanmarDigits(PICTURES.length), books: toMyanmarDigits(gifts.length) })
            : tStudio(uiLang, 'hero_sub', { pics: PICTURES.length, books: gifts.length })}</p>
          <div className="studio-actions">
            <a href={pageFile + '?paint=1&lang=' + uiLang + '&theme=all-pictures'} data-activity="paint"><Paintbrush />{tStudio(uiLang, 'start_painting')}</a>
            <a
              href="/five-colouring-adventures.pdf"
              download
              data-activity="pdf"
              onClick={async (e) => {
                setRequested(true);
                if (!isNativeMobile) return;
                e.preventDefault();
                if (pdfSaving) return;
                setPdfSaving(true);
                setPdfSaved(false);
                const res = await saveUrlFile(
                  '/five-colouring-adventures.pdf',
                  'five-colouring-adventures.pdf',
                  'application/pdf',
                );
                setPdfSaving(false);
                if (res?.ok) {
                  setPdfSaved(true);
                  window.setTimeout(() => setPdfSaved(false), 3000);
                }
              }}
            >
              <Download />
              {pdfSaving
                ? tStudio(uiLang, 'saving')
                : pdfSaved
                  ? tStudio(uiLang, 'saved')
                  : tStudio(uiLang, 'free_pdf')}
            </a>
            {import.meta.env.VITE_MOBILE_APP !== '1' && (
              <a href="/" className="studio-books-link">
                <ShoppingBag />{my ? 'စာအုပ်နမူနာ' : 'Book previews'}
              </a>
            )}
          </div>
          <small>{isNativeMobile
            ? (my ? 'အခမဲ့ A4 · အိမ်သုံးအတွက်သာ' : 'Free A4 PDF · Personal home use')
            : (my
              ? 'အခမဲ့ A4 · အိမ်သုံးအတွက်သာ · ဆိုင်/ပြန်ရောင်းလိုပါက လိုင်စင်မှာယူနိုင်ပါသည်'
              : 'Free A4 PDF · Personal home use · Free book previews')}</small>
          {(artistStats.painted > 0 || artistStats.badges > 0) && (
            <a className="studio-artist-pill" href={pageFile + '?paint=1&lang=' + uiLang + '&theme=all-pictures'}>
              <span>🔥 <b>{artistStats.streak || 1}d</b></span>
              <span>·</span>
              <span>🎨 <b>{artistStats.painted}</b></span>
              <span>·</span>
              <span>🏆 <b>{artistStats.badges}/{artistStats.totalBadges}</b></span>
            </a>
          )}
        </div>
      </section>
      )}
      {!isNativeMobile && !storiesView && requested && (
        <div className="studio-post-download" role="region" aria-label="Paid printable PDF options" data-testid="post-download-upsell">
          <div>
            <strong>
              {my
                ? '✅ အခမဲ့ PDF ဒေါင်းလုဒ် စတင်နေပါပြီ — နောက်ထပ် Paid စာအုပ်များ လိုအပ်ပါသလား?'
                : '✅ Free PDF started! Ready for more print-ready books?'}
            </strong>
            <small>
              {my
                ? 'စာအုပ်နမူနာများကို အခမဲ့ ကြည့်နိုင်ပါသည်။ VIP ဝယ်ရန် မလိုပါ။'
                : 'See inside every book and try a free sample. No VIP needed.'}
            </small>
          </div>
          <div className="studio-post-download-actions">
            <a href="/" className="is-primary">
              {my ? 'Paid PDF စာအုပ်များ ကြည့်မယ်' : 'Preview print books'} <ArrowRight />
            </a>
            <a href={pageFile + '?book=1&lang=' + uiLang} data-activity="book">
              {my ? 'A4/A5 စိတ်ကြိုက်စာအုပ် လုပ်မယ်' : 'Create A4/A5 Book'}
            </a>

          </div>
        </div>
      )}
      {!storiesView && (
      <section className="studio-section" id="join-videos">
        <button
          type="button"
          className="vj-launch-card"
          data-testid="studio-join-videos-btn"
          onClick={() => setJoinerOpen(true)}
        >
          <span className="vj-launch-card-left">
            <span className="vj-launch-icon"><Film size={22} /></span>
            <span>
              <strong>{uiLang === 'my' ? 'ဗီဒီယို ၂ ခု ဆက်မည် (Join 2 Videos)' : 'Join 2 Videos into 1 MP4'}</strong>
              <small>
                {uiLang === 'my'
                  ? 'မွေးနေ့ကတ် + မိသားစုဗီဒီယို သို့မဟုတ် Time-Lapse + ပြီးစီးပုံ · ဖုန်းထဲတွင်သာ ($0)'
                  : 'Stitch a Birthday Card + family clip or Time-Lapse + reveal · 100% on-device'}
              </small>
            </span>
          </span>
          <span className="vj-launch-pill">{uiLang === 'my' ? 'ဖွင့်မည်' : 'Open'}</span>
        </button>
      </section>
      )}
      {!storiesView && (
      <section className="studio-section" id="pdf-library">
        <div className="studio-section-title">
          <h2>{tStudio(uiLang, 'pdf_library')}</h2>
          <a href={pageFile + '?book=1&lang=' + uiLang} data-activity="book">
            {tStudio(uiLang, 'custom_book_studio')} <ArrowRight />
          </a>
        </div>
        <div className="studio-pdf-grid">
          {FREE_PDF_LIBRARY.map((pdf) => {
            const saving = libSavingId === pdf.id;
            const saved = libSavedId === pdf.id;
            const openPdfPreview = () => setPreviewBook({
              id: pdf.id,
              title: pdf.en,
              titleMy: pdf.my,
              specs: pdf.specs,
              note: pdf.note,
              pages: pdf.pages,
              customizeHref: pageFile + '?book=1&lang=' + uiLang,
              primaryLabel: my ? 'PDF သိမ်းမည်' : 'Save Free PDF',
              primaryIcon: 'download',
              href: pdf.href,
              file: pdf.file,
            });
            return (
              <div key={pdf.id} className="studio-pdf-card">
                <button
                  type="button"
                  className="studio-pdf-thumb"
                  style={{ padding: 0, cursor: 'pointer' }}
                  onClick={openPdfPreview}
                  aria-label={`Look inside ${pdf.en}`}
                >
                  <img src={pdf.thumb} alt="" width="160" height="160" loading="lazy" />
                  <span className={pdf.badge.startsWith('NEW') ? 'studio-pdf-badge is-new' : 'studio-pdf-badge'}>{pdf.badge}</span>
                </button>
                <div className="studio-pdf-meta">
                  <strong>{my ? pdf.my : pdf.en}</strong>
                  <small>{pdf.meta}</small>
                  <div className="studio-pdf-actions">
                    <button
                      type="button"
                      className="studio-pdf-preview-btn"
                      onClick={openPdfPreview}
                    >
                      <Eye size={12} /> {tStudio(uiLang, 'look_inside')}
                    </button>
                    <a
                      className="studio-pdf-dl"
                      href={pdf.href}
                      download={pdf.file}
                      data-activity="pdf"
                      onClick={async (e) => {
                        if (!isNativeMobile) return;
                        e.preventDefault();
                        if (libSavingId) return;
                        setLibSavingId(pdf.id);
                        setLibSavedId('');
                        const res = await saveUrlFile(pdf.href, pdf.file, 'application/pdf');
                        setLibSavingId('');
                        if (res?.ok) {
                          setLibSavedId(pdf.id);
                          window.setTimeout(() => setLibSavedId(''), 3000);
                        }
                      }}
                    >
                      <Download size={13} />
                      {saving ? tStudio(uiLang, 'saving') : saved ? tStudio(uiLang, 'saved') : tStudio(uiLang, 'save_pdf')}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <BookPreviewModal
          key={previewBook?.id || 'none'}
          book={previewBook}
          lang={lang}
          isNativeMobile={isNativeMobile}
          onClose={() => setPreviewBook(null)}
          onPrimaryAction={async (b) => {
            if (isNativeMobile) {
              setLibSavingId(b.id);
              const res = await saveUrlFile(b.href, b.file, 'application/pdf');
              setLibSavingId('');
              if (res?.ok) {
                setLibSavedId(b.id);
                window.setTimeout(() => setLibSavedId(''), 3000);
              }
              setPreviewBook(null);
            } else {
              const a = document.createElement('a');
              a.href = b.href;
              a.download = b.file;
              a.click();
            }
          }}
        />
      </section>
      )}
      {isNativeMobile && !storiesView && <AppBookShelf lang={uiLang} />}
      <section id="books" className="studio-section">
        <div className="studio-section-title">
          <h2>{tStudio(uiLang, 'storybooks')}</h2>
          {isNativeMobile && !storiesView ? (
            <a href={pageFile + '?view=stories&lang=' + uiLang}>
              {tStudio(uiLang, 'see_all')} {uiLang === 'my' ? toMyanmarDigits(gifts.length) : gifts.length} <ArrowRight />
            </a>
          ) : !storiesView ? (
            <button type="button" onClick={() => setBooksExpanded((v) => !v)}>
              {booksExpanded
                ? tStudio(uiLang, 'show_fewer')
                : `${tStudio(uiLang, 'see_all')} ${uiLang === 'my' ? toMyanmarDigits(gifts.length) : gifts.length}`} <ArrowRight />
            </button>
          ) : (
            <a href={pageFile + '?book=1&lang=' + uiLang} data-activity="book"><BookPlus />{tStudio(uiLang, 'create_book')}</a>
          )}
        </div>
        {(storiesView || booksExpanded) && (
          <>
            <BedtimeStoryPlayer lang={lang} />
            <details className="studio-buddy-accordion">
              <summary>
                <span>{tStudio(uiLang, 'ai_story_buddy')}</span>
              </summary>
              <LiveStoryBuddy lang={lang} />
            </details>
            <div className="studio-book-filters" role="tablist" aria-label="Filter storybooks">
              <button type="button" role="tab" aria-selected={bookFilter === 'all'} onClick={() => setBookFilter('all')}>
                {tStudio(uiLang, 'filter_all', { count: uiLang === 'my' ? toMyanmarDigits(gifts.length) : gifts.length })}
              </button>
              <button type="button" role="tab" aria-selected={bookFilter === 'free'} onClick={() => setBookFilter('free')}>
                {tStudio(uiLang, 'filter_free', { count: uiLang === 'my' ? toMyanmarDigits(freeCount) : freeCount })}
              </button>
              <button type="button" role="tab" aria-selected={bookFilter === 'vip'} onClick={() => setBookFilter('vip')}>
                {tStudio(uiLang, 'filter_vip', { count: uiLang === 'my' ? toMyanmarDigits(vipCount) : vipCount })}
              </button>
              {aiStoryIds.length > 0 && (
                <button type="button" role="tab" aria-selected={bookFilter === 'ai'} onClick={() => setBookFilter('ai')}>
                  {tStudio(uiLang, 'filter_ai', { count: uiLang === 'my' ? toMyanmarDigits(aiStoryIds.length) : aiStoryIds.length })}
                </button>
              )}
            </div>
          </>
        )}
        <div className="studio-books">
          {displayedBooks.map((gift, index) => {
            const theme = THEMES.find(t => t.id === 'story-' + gift.id);
            const free = isStoryFree(gift.id);
            const hasAi = aiStoryIds.includes(gift.id);
            return <a key={gift.id} className="studio-book-card" href={storyPath(gift, lang) + (isNativeMobile ? 'index.html' : '') + '?via=story'} data-activity="read">
              <div className="studio-book-thumb">
                <img src={'/story-thumbs/' + gift.id + '.webp'} alt="" width="480" height="340"
                  loading={index < 6 ? 'eager' : 'lazy'} decoding="async" />
                {!free && !isClub && <span className="studio-tier-vip">VIP</span>}
                {free && <span className="studio-tier-free">FREE</span>}
                {hasAi && <span className="studio-tier-ai">✨ AI Voice</span>}
              </div>
              <div className="studio-book-meta">
                <strong>{theme.label[lang]}<ArrowRight /></strong>
                {my && <small lang="en">{theme.label.en}</small>}
              </div>
            </a>;
          })}
        </div>
      </section>
      {!storiesView && (
      <section className="studio-section" id="pictures">
        <div className="studio-section-title">
          <h2>{tStudio(uiLang, 'pick_picture')}</h2>
          {isNativeMobile ? (
            <a href={pageFile + '?paint=1&lang=' + uiLang + '&theme=all-pictures'} data-activity="paint">
              {tStudio(uiLang, 'paint_all', { count: uiLang === 'my' ? toMyanmarDigits(PICTURES.length) : PICTURES.length })} <ArrowRight />
            </a>
          ) : (
            <button type="button" aria-expanded={expanded} aria-controls="picture-list" onClick={() => setExpanded(!expanded)}>
              {expanded ? tStudio(uiLang, 'show_fewer') : tStudio(uiLang, 'view_all', { count: uiLang === 'my' ? toMyanmarDigits(PICTURES.length) : PICTURES.length })}<ArrowRight />
            </button>
          )}
        </div>
        <div id="picture-list" className="studio-pictures">
          {pics.map(pic => {
            const locked = !isClub && !isPictureFree(pic.artId);
            return <a key={pic.artId} data-activity="paint" href={pageFile + '?paint=1&lang=' + uiLang + '&theme=all-pictures&scene=' + (PICTURES.indexOf(pic) + 1)}>
              <img loading="lazy" src={pictureCard(pic.artId)} alt="" width="160" height="160" />
              {locked && <span className="studio-pic-vip">VIP</span>}
              {uiLang === 'my' ? pic.my : pic.en}
            </a>;
          })}
        </div>
      </section>
      )}
      <PaidPacksSection lang={uiLang} />
      {!storiesView && (
      <footer>
        {!isNativeMobile && (
          <>
            <a data-activity="follow" href="https://www.facebook.com/1733566293589061" target="_blank" rel="noreferrer">
              Facebook <ArrowRight />
            </a>
            {' · '}
            <a href="https://wa.me/66825674570" target="_blank" rel="noreferrer">
              WhatsApp
            </a>
            {' · '}
          </>
        )}
        {isNativeMobile && (
          <p>
            <a className="studio-feedback-chat" href={TELEGRAM_SHOP_URL + '?start=help'} target="_blank" rel="noreferrer">
              <Send size={14} /> {tStudio(uiLang, 'fb_chat')}
            </a>
          </p>
        )}
        <a href="/privacy/">{tStudio(uiLang, 'privacy_link')}</a>
        {!isNativeMobile && (
          <p className="studio-verify-note" style={{ margin: '10px auto 0', maxWidth: 680, fontSize: 12, lineHeight: 1.5, color: '#4b635e' }}>
            🛡️ {my
              ? 'တရားဝင် Trendy ချန်နယ်များသာ အသုံးပြုပါ — trendyshop.app · Telegram @TrendyAppShop_bot · WhatsApp +66 82 567 4570။ လိုဂိုတု/အတုအပ ပေ့ချ်များထံမှ ကုဒ်နှင့် PDF များ မဝယ်ယူပါနှင့်။'
              : 'Official Trendy channels ONLY: trendyshop.app · Telegram @TrendyAppShop_bot · WhatsApp +66 82 567 4570. All unlock codes are server-verified — never buy from fake pages copying our logo.'}
          </p>
        )}
      </footer>
      )}
    </main>
    <VideoJoinerModal
      open={joinerOpen}
      lang={uiLang}
      onClose={() => setJoinerOpen(false)}
    />
    <MobileTabBar active={storiesView ? 'stories' : 'studio'} lang={uiLang} basePrefix="./" />
  </div>;
}
