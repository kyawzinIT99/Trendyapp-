import { useEffect, useRef, useState } from 'react';
import {
  Check, Copy, Crown, Download, Eye, KeyRound, LockOpen, Send, Star,
} from 'lucide-react';
import BookPreviewModal from './BookPreviewModal.jsx';
import BuyPanel from '../shop/BuyPanel.jsx';
import { canBuy, CLUB_CHECKOUT, LIVE_CHECKOUT, TEST_CHECKOUT } from '../shop/checkout.js';
import { CLUB_PRODUCTS, formatPrice, PRODUCTS } from '../shop/products.js';

import { toMyanmarDigits } from './catalog.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { openNativeTranslateWeb, saveUrlFile } from '../services/nativeDownload.js';
import { readSavedTranslateCode } from '../translate/translateApi.js';
import {
  useClubAccess,
  saveClubSession,
} from '../services/clubAccess.js';
import {
  FALLBACK_PAID_PACKS,
  fetchPaidPacks,
  formatPackPrice,
  redeemPackCode,
  STUDIO_SERVICES,
  submitStudioFeedback,
  followStripeCheckout,
} from './paidPacks.js';

const isNativeMobile = import.meta.env.VITE_MOBILE_APP === '1';
const FEEDBACK_SERVICES = [
  STUDIO_SERVICES.club_subscription,
  STUDIO_SERVICES.birthday_card,
  STUDIO_SERVICES.story_books,
  STUDIO_SERVICES.painting,
  STUDIO_SERVICES.paid_pack,
];

export default function PaidPacksSection({ lang = 'en' }) {
  const uiLang = readStudioLang(lang);
  const tr = (k, v) => tStudio(uiLang, k, v);
  const my = uiLang === 'my';
  const { isClub, session, autoUnlockState, signOutClub } = useClubAccess();
  const [packs, setPacks] = useState([]);
  const [loadingPacks, setLoadingPacks] = useState(true);
  const [copiedClubCode, setCopiedClubCode] = useState(false);
  const [pdfSavingId, setPdfSavingId] = useState('');
  const [pdfNotice, setPdfNotice] = useState(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unlocked, setUnlocked] = useState(null);
  const [mobileTab, setMobileTab] = useState('code'); // 'code' | 'register'
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBusy, setRegBusy] = useState(false);
  const [regStatus, setRegStatus] = useState(null);

  const [checkoutNotice, setCheckoutNotice] = useState('');
  const noticeRef = useRef(null);
  const [fbService, setFbService] = useState('club_subscription');
  const [fbRating, setFbRating] = useState(5);
  const [fbName, setFbName] = useState('');
  const [fbComment, setFbComment] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbStatus, setFbStatus] = useState(null);
  const [previewPack, setPreviewPack] = useState(null);

  useEffect(() => {
    const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches;
    const focusCodeBox = (delay = 120) => {
      setTimeout(() => {
        const card = document.querySelector('#packs .studio-mobile-vip-card');
        const box = card || document.getElementById('vip-unlock') || document.getElementById('packs');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (!isTouch()) {
          document.getElementById('pack-unlock-code')?.focus({ preventScroll: true });
        }
      }, delay);
    };
    const openUnlock = () => {
      setMobileTab('code');
      setUnlockOpen(true);
      setError('');
      focusCodeBox(100);
    };
    window.addEventListener('trendy-open-unlock', openUnlock);
    const scrollToHash = () => {
      const targetId = window.location.hash.slice(1);
      if (targetId === 'print-packs' || targetId === 'packs' || targetId === 'vip-unlock') {
        if (targetId === 'packs' || targetId === 'vip-unlock') {
          setMobileTab('code');
          setUnlockOpen(true);
          setError('');
          requestAnimationFrame(() => focusCodeBox(140));
          return;
        }
        requestAnimationFrame(() => {
          setTimeout(() => {
            document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 120);
        });
      }
    };
    scrollToHash();
    window.addEventListener('hashchange', scrollToHash);
    return () => {
      window.removeEventListener('trendy-open-unlock', openUnlock);
      window.removeEventListener('hashchange', scrollToHash);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (isNativeMobile) return;
    fetchPaidPacks().catch(() => []).then((rows) => {
      if (!active) return;
      setPacks(rows.filter(row => row?.active && FALLBACK_PAID_PACKS.some(p => p.id === row.id)));
      setLoadingPacks(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const sessionId = url.searchParams.get('session_id');
    if (!sessionId) return;
    for (const key of ['session_id', 'plan_id', 'pack_id']) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    if (isNativeMobile || !/^cs_(test|live)_[a-zA-Z0-9_]+$/.test(sessionId)) return;
    // The return URL is not proof of purchase. Codes go only to the checkout email.
    followStripeCheckout(sessionId, (status) => {
      setMobileTab('code');
      setUnlockOpen(true);
      setCheckoutNotice({
        sent: 'Thank you! Payment confirmed. Check your checkout email for your code, then enter it here.',
        pending: 'Thank you! Confirming your payment. Please do not pay again.',
      }[status] || 'Unable to confirm checkout. Contact support before paying again.');
    });
  }, []);

  useEffect(() => {
    if (checkoutNotice) noticeRef.current?.scrollIntoView({ block: 'center' });
  }, [checkoutNotice]);

  async function handleRedeem(event) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError(my ? 'သော့ဖွင့်ကုဒ် (CLUB- သို့မဟုတ် TRN-) ထည့်ပါ။' : 'Enter your CLUB- or TRN- unlock code.');
      return;
    }
    setBusy(true);
    setError('');
    setUnlocked(null);
    try {
      const result = await redeemPackCode(trimmed);
      setUnlocked(result);
      if (result?.membership) {
        saveClubSession(result.membership, trimmed);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFeedbackSubmit(event) {
    event.preventDefault();
    if (!fbComment.trim()) {
      setFbStatus({ ok: false, text: my ? 'အကြံပြုစာ တိုတိုတစ်ကြောင်း ရေးပေးပါ။' : 'Please write a short comment.' });
      return;
    }
    setFbBusy(true);
    setFbStatus(null);
    try {
      await submitStudioFeedback({
        serviceType: fbService,
        rating: fbRating,
        displayName: fbName.trim(),
        comment: fbComment.trim(),
        lang,
      });
      setFbComment('');
      setFbStatus({
        ok: true,
        text: my
          ? 'ကျေးဇူးတင်ပါတယ်။ သင့်အကြံပြုချက်ကို လက်ခံရရှိပြီးပါပြီ။'
          : 'Thank you! Your rating and feedback were received directly by Trendy Studio.',
      });
    } catch (err) {
      setFbStatus({ ok: false, text: err.message });
    } finally {
      setFbBusy(false);
    }
  }


  async function refreshVipDownloads() {
    const activeCode = session?.memberCode || code.trim();
    if (!activeCode || busy) return;
    setBusy(true);
    setError('');
    setPdfNotice(null);
    try {
      const result = await redeemPackCode(activeCode);
      setUnlocked(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePdfDownload(e, pack, url, size = '') {
    const packId = (pack?.id || 'trendy-pack') + size;
    if (!isNativeMobile) return;
    e.preventDefault();
    if (pdfSavingId) return;
    setPdfSavingId(packId);
    setPdfNotice(null);
    const filename = `${String(packId).replace(/[^a-z0-9_-]/gi, '-')}.pdf`;
    const res = await saveUrlFile(url, filename, 'application/pdf');
    setPdfSavingId('');
    if (res?.ok) {
      setPdfNotice({
        ok: true,
        text: my ? `Downloads ထဲသိမ်းပြီး: ${filename}` : `Saved to ${res.location || 'Downloads'}: ${filename}`,
      });
    } else if (!res?.cancelled) {
      setPdfNotice({
        ok: false,
        text: res?.error || (my ? 'PDF ဒေါင်းလုဒ် မအောင်မြင်ပါ။ လင့်ခ်အသစ် ပြန်ယူပါ။' : 'Could not save PDF. Tap refresh to get a new link.'),
      });
    }
  }

  // Some books come as two files, A4 and A5.
  function pdfLinks(pack, { downloadUrl, a5Url }) {
    const files = a5Url ? [['-A4', downloadUrl], ['-A5', a5Url]] : [['', downloadUrl]];
    return files.map(([size, url]) => (
      <a
        key={size}
        href={url}
        target="_blank"
        rel="noreferrer"
        download
        onClick={(e) => handlePdfDownload(e, pack, url, size)}
      >
        <Download size={14} />
        {pdfSavingId === (pack?.id || 'trendy-pack') + size ? '…'
          : size ? size.slice(1) + ' PDF' : (my ? 'PDF သိမ်းမည်' : 'Save PDF')}
      </a>
    ));
  }

  const vipCard = (
    <div className="studio-mobile-vip-card">
      <div className="studio-mobile-vip-head">
        <span className="studio-mobile-vip-icon" aria-hidden="true">
          <Crown size={20} />
        </span>
        <div className="studio-mobile-vip-copy">
          <h2>{isClub ? tr('vip_active_title') : 'Trendy Club VIP'}</h2>
          <p>
            {isClub
              ? [session?.memberCode, session?.renewsAt?.slice(0, 10)].filter(Boolean).join(' · ')
              : isNativeMobile ? tr('vip_note_mobile') : tr('vip_card_sub')}
          </p>
        </div>
      </div>

      {/* No price, link or mention of the website: the app stores do not allow pointing to outside payment. */}
      {isNativeMobile && !isClub && (
        <div className="studio-mobile-vip-info">
          <ul>
            {tr('vip_card_sub').split(' · ').slice(0, 3).map(text => <li key={text}><Check size={15} aria-hidden="true" />{text}</li>)}
          </ul>
          <ol>
            {[1, 2, 3].map(n => <li key={n}>{tr('vip_step_' + n)}</li>)}
          </ol>
        </div>
      )}

      {autoUnlockState?.status && autoUnlockState.status !== 'idle' && (
        <p className={autoUnlockState.status === 'error' ? 'studio-unlock-error' : 'studio-mobile-vip-status'} role="status">
          {autoUnlockState.status === 'unlocking' && (my ? 'VIP ဖွင့်နေပါသည်…' : 'Activating VIP…')}
          {autoUnlockState.status === 'unlocked' && (my ? 'VIP ဖွင့်ပြီးပါပြီ!' : 'VIP unlocked!')}
          {autoUnlockState.status === 'error' && autoUnlockState.error}
        </p>
      )}

      {isClub ? (
        <div className="studio-mobile-vip-actions">
          {session?.memberCode && (
            <button
              type="button"
              className="studio-mobile-vip-btn is-primary"
              disabled={busy}
              onClick={refreshVipDownloads}
            >
              <Download size={15} />
              {busy ? '…' : tr('vip_pdf_downloads')}
            </button>
          )}
          {session?.memberCode && (
            <button
              type="button"
              className="studio-mobile-vip-btn is-secondary"
              onClick={() => {
                if (navigator.clipboard?.writeText) {
                  navigator.clipboard.writeText(session.memberCode).then(() => setCopiedClubCode(true)).catch(() => {});
                }
              }}
            >
              {copiedClubCode ? <Check size={16} /> : <Copy size={16} />}
              {copiedClubCode ? tr('vip_copied') : tr('vip_copy_code')}
            </button>
          )}
          <button
            type="button"
            className="studio-mobile-vip-btn is-ghost"
            onClick={() => {
              signOutClub();
              setUnlocked(null);
              setPdfNotice(null);
              setCode('');
              setCopiedClubCode(false);
            }}
          >
            {tr('vip_sign_out')}
          </button>
          <a
            className="studio-mobile-vip-trans"
            href={(isNativeMobile ? '../translate/index.html' : '../translate/') + '?lang=' + uiLang}
            onClick={(e) => {
              if (isNativeMobile && openNativeTranslateWeb(readSavedTranslateCode())) {
                e.preventDefault();
              }
            }}
          >
            {tr('vip_need_translate')}
          </a>
        </div>
      ) : (
        <div className="studio-mobile-vip-tabs" role="tablist" aria-label={my ? 'VIP ရွေးချယ်မှု' : 'VIP options'}>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'code'}
            className={mobileTab === 'code' ? 'is-active' : ''}
            onClick={() => {
              setMobileTab('code');
              setUnlockOpen(true);
              setError('');
              if (!window.matchMedia?.('(pointer: coarse)').matches) {
                setTimeout(() => document.getElementById('pack-unlock-code')?.focus({ preventScroll: true }), 60);
              }
            }}
          >
            <KeyRound size={15} />
            {tr('vip_enter_code')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'register'}
            className={mobileTab === 'register' ? 'is-active' : ''}
            onClick={() => {
              setMobileTab('register');
              setUnlockOpen(true);
              setRegStatus(null);
            }}
          >
            <Send size={15} />
            {tr('vip_register_email')}
          </button>
        </div>
      )}

      {/* Members need this box too: books sold separately come with their own TRN- code. */}
      {unlockOpen && (isClub || mobileTab === 'code') && (
        <form id="vip-unlock" className="studio-mobile-vip-form" onSubmit={handleRedeem}>
          <div className="studio-mobile-vip-input-row">
            <input
              id="pack-unlock-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setUnlocked(null);
                setError('');
              }}
              disabled={busy}
              placeholder={isClub ? 'TRN-XXXX-XXXX' : 'CLUB-… / TRN-…'}
              autoComplete="off"
              spellCheck="false"
              aria-label="VIP or book code"
            />
            <button type="submit" disabled={busy}>
              <LockOpen size={16} />
              {busy ? '…' : tr('vip_unlock')}
            </button>
          </div>
          {!isClub && error && <p className="studio-unlock-error" role="alert">{error}</p>}
        </form>
      )}
      {unlockOpen && !isClub && mobileTab === 'register' && (
        <form
          className="studio-mobile-vip-form studio-mobile-vip-register"
          onSubmit={async (e) => {
            e.preventDefault();
            const email = regEmail.trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              setRegStatus({ ok: false, text: my ? 'မှန်ကန်သော အီးမေးလ် ထည့်ပါ။' : 'Please enter a valid email address.' });
              return;
            }
            setRegBusy(true);
            setRegStatus(null);
            try {
              const res = await fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-vip-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  buyerEmail: email,
                  memberName: regName.trim() || 'Trendy Family',
                  platform: isNativeMobile ? (window.Capacitor?.getPlatform?.() || 'mobile') : 'web',
                  requestType: 'inquiry',
                }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok || !data?.ok) {
                throw new Error(data?.message || (my ? 'ပေးပို့၍ မရသေးပါ။ နောက်မှ ပြန်စမ်းပါ။' : 'Request could not be sent yet. Please try again.'));
              }
              setRegEmail('');
              setRegName('');
              setRegStatus({
                ok: true,
                text: my ? 'စုံစမ်းမှုကို လက်ခံရရှိပါပြီ။ အီးမေးလ်ဖြင့် ပြန်ကြားပါမည်။ ငွေပေးချေမှု အတည်ပြုချက် မဟုတ်ပါ။'
                  : 'Request received. We will reply by email. This is not a payment confirmation.',
              });
            } catch (err) {
              setRegStatus({ ok: false, text: err.message });
            } finally {
              setRegBusy(false);
            }
          }}
        >
          <input
            type="text"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            disabled={regBusy}
            placeholder={my ? 'နာမည် (ထည့်လိုက)' : 'Your name (optional)'}
            maxLength={80}
            autoComplete="name"
            aria-label="Your name"
          />
          <div className="studio-mobile-vip-input-row">
            <input
              type="email"
              required
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              disabled={regBusy}
              placeholder={my ? 'example@gmail.com' : 'name@gmail.com'}
              maxLength={254}
              autoComplete="email"
              aria-label="Email address"
            />
            <button type="submit" disabled={regBusy}>
              {regBusy ? '…' : tr('vip_submit')}
            </button>
          </div>
          {isNativeMobile && !regStatus && (
            <p className="studio-mobile-vip-note">
              {my ? 'မိဘများအတွက်သာ။ မေးမြန်းရန်သာဖြစ်ပြီး ငွေပေးချေခြင်း မဟုတ်ပါ။'
                : 'For parents. This only sends a request; it is not a payment.'}
            </p>
          )}
          {regStatus && (
            <p className={regStatus.ok ? 'studio-mobile-vip-status' : 'studio-unlock-error'} role="status">
              {regStatus.text}
            </p>
          )}
        </form>
      )}

      {checkoutNotice && <p role="status" ref={noticeRef} className="studio-checkout-notice">{checkoutNotice}</p>}

      {isClub && error && <p className="studio-unlock-error" role="alert">{error}</p>}

      {isClub && unlocked?.membership && Array.isArray(unlocked.packs) && unlocked.packs.length > 0 && (
        <div className="studio-mobile-vip-pdfs" role="region" aria-label={my ? 'ဖွင့်ပြီး PDF စာအုပ်များ' : 'Unlocked PDF Downloads'}>
          <small>
            {my ? 'VIP PDF ဒေါင်းလုဒ်လင့်ခ်များ (၅ မိနစ် အသုံးပြုနိုင်)' : 'VIP PDF Downloads (valid 5 min)'}
          </small>
          {unlocked.packs.map((entry) => {
            const p = entry.pack || {};
            const title = p[my ? 'title_my' : 'title_en'] || p.title_en || p.id;
            return (
              <div key={p.id} className="studio-mobile-vip-pdf-row">
                <span>{title}</span>
                {pdfLinks(p, entry)}
              </div>
            );
          })}
        </div>
      )}

      {unlocked && !unlocked.membership && unlocked.downloadUrl && (
        <div className="studio-mobile-vip-pdfs" role="region" aria-label={my ? 'PDF ဒေါင်းလုဒ်' : 'Unlocked PDF'}>
          <small>
            {unlocked.unlockCode ? `${unlocked.unlockCode} · ` : ''}
            {Number.isFinite(unlocked.remainingDownloads)
              ? (my ? `ကျန် ${toMyanmarDigits(unlocked.remainingDownloads)} ကြိမ်` : `${unlocked.remainingDownloads} downloads left`)
              : (my ? '၅ မိနစ်အတွင်း ဒေါင်းလုဒ်ဆွဲပါ' : 'Download link valid 5 min')}
          </small>
          <div className="studio-mobile-vip-pdf-row">
            <span>{unlocked.pack?.[my ? 'title_my' : 'title_en'] || unlocked.pack?.title_en || 'Printable PDF'}</span>
            {pdfLinks(unlocked.pack, unlocked)}
          </div>
        </div>
      )}

      {pdfNotice && (
        <p className={pdfNotice.ok ? 'studio-mobile-vip-status' : 'studio-unlock-error'} role="status">
          {pdfNotice.text}
        </p>
      )}
    </div>
  );

  if (isNativeMobile) {
    return (
      <section id="packs" className="studio-mobile-vip" aria-label={my ? 'Trendy VIP အသုံးပြုခွင့်' : 'Trendy Club VIP Access'}>
        {vipCard}
      </section>
    );
  }

  return (
    <section id="packs" className="studio-packs-section" aria-label={my ? 'Trendy Studio Club နှင့် အထူးစာအုပ်များ' : 'Trendy Studio Club & Print Packs'}>
      <div className="studio-mobile-vip studio-web-vip">
        {vipCard}
      </div>
      {CLUB_CHECKOUT && !isClub && <BuyPanel products={CLUB_PRODUCTS} lang={uiLang} />}
      <div id="print-packs" className="studio-single-packs-heading">
        <h3>{tr('packs_title')}</h3>
        <p>{tr('packs_sub1')}</p>
        {!LIVE_CHECKOUT && !TEST_CHECKOUT && <p>{my ? 'ငွေပေးချေမှု ခေတ္တပိတ်ထားပါသည်။ နမူနာများကို အခမဲ့ကြည့်နိုင်ပါသည်။' : 'Checkout is paused. Free samples and existing codes are available.'}</p>}
      </div>

      {packs.length === 0 && (
        <p role="status">{loadingPacks
          ? tr('packs_loading')
          : tr('packs_empty')}</p>
      )}

      <div className="studio-packs">
        {packs.map((pack) => {
          const title = my ? pack.title_my : pack.title_en;
          const shop = pack.id === 'shop-school-commercial-pack';
          const onSale = canBuy(pack.id);
          const summary = shop
            ? (my ? 'မျက်နှာဖုံး ၃၀ နှင့် ဆေးခြယ်ပုံ ၇၉ ပုံ။ ပုံနှိပ်ထားသော စာအုပ်များကိုသာ ရောင်းချနိုင်သည်။ PDF ဖိုင်ကို ပြန်မရောင်းရပါ။' : '30 covers and 79 colouring sheets. Sell printed copies, not the digital PDF.')
            : (my ? 'မျက်နှာဖုံး ၁ ခု နှင့် ဆေးခြယ်ပုံ ၃၅ ပုံ။ အိမ်သုံးအတွက်သာ။' : 'One cover and 35 colouring sheets for personal use at home.');
          const pagesLabel = my
            ? `${toMyanmarDigits(pack.page_count)} မျက်နှာ ${shop ? 'A4' : 'A4 + A5'}`
            : `${pack.page_count} ${shop ? 'A4 pages' : 'pages · A4 + A5'}`;
          const openPackPreview = () => setPreviewPack({
            id: pack.id,
            pack,
            title: pack.title_en,
            titleMy: pack.title_my,
            specs: shop
              ? ['109 A4 pages', '30 color covers + 79 B&W plates', 'Zero trim', 'Commercial print & sell']
              : ['36 pages, A4 and A5', '1 color cover + 35 B&W plates', 'Zero trim', 'Marker-safe single-sided'],
            note: shop
              ? (my
                ? 'ဤနမူနာတွင် FREE PREVIEW စာသား ပါရှိပါသည်။ လိုင်စင်ဝယ်ယူပြီးပါက အဆိုပါစာသား ဖယ်ရှားထားသည့် စာအုပ်အစုံ ရရှိမည်ဖြစ်ပြီး ပုံနှိပ်ရောင်းချခွင့် ရရှိပါမည်။'
                : 'These sample pages carry a FREE PREVIEW footer. The paid license removes it and grants rights to print and sell physical copies (not the digital PDF).')
              : (my
                ? 'ဤနမူနာသည် တကယ့် PDF စာအုပ်အတွင်းမှ တိုက်ရိုက် ထုတ်ပြထားသော စာမျက်နှာများ ဖြစ်ပါသည်။ အိမ်သုံးအတွက်သာ ဖြစ်ပါသည်။'
                : 'Real unedited pages straight from the downloadable PDF. Personal home use only.'),
            samplePdfHref: shop ? '/samples/shop-license-sample.pdf' : '/samples/cozy-cute-sample.pdf',
            samplePdfLabel: my ? 'နမူနာ ၄ မျက်နှာ PDF' : '4-Page Sample PDF',
            pages: shop
              ? [
                { src: '/previews/shop-school-commercial-pack-1.webp', label: 'Sample Cover · Skate Shiba Day' },
                { src: '/previews/shop-school-commercial-pack-2.webp', label: 'Plate 01 · Little Sea Turtle' },
                { src: '/previews/shop-school-commercial-pack-3.webp', label: 'Plate 02 · Kitten Submarine' },
                { src: '/previews/shop-school-commercial-pack-4.webp', label: 'Plate 03 · Rainbow Whale' },
              ]
              : [
                { src: '/previews/cozy-cute-bold-easy-1.webp', label: 'Full-Color Cover' },
                { src: '/previews/cozy-cute-bold-easy-2.webp', label: 'Page 01 · Boba Tea Cafe' },
                { src: '/previews/cozy-cute-bold-easy-3.webp', label: 'Page 02 · Cozy Cat Bedroom' },
                { src: '/previews/cozy-cute-bold-easy-4.webp', label: 'Page 03 · Bear Chef Ramen Stall' },
              ],
          });

          return (
            <article key={pack.id} id={pack.id} className="studio-pack-card">
              <div className="studio-pack-cover">
                <button
                  type="button"
                  className="studio-pack-cover-btn"
                  onClick={openPackPreview}
                  aria-label={`Look inside ${title}`}
                >
                  <img
                    src={shop ? pack.cover_path || '/cover-cyber.jpg' : '/painted/cozy-boba-panda.webp'}
                    alt={title}
                    width="160"
                    height="160"
                    loading="lazy"
                  />
                </button>
                <a className="studio-sample-link" href={shop ? '/samples/shop-license-sample.pdf' : '/samples/cozy-cute-sample.pdf'} target="_blank" rel="noreferrer">
                  {tr('packs_sample_pdf')}
                </a>
              </div>
              <div className="studio-pack-body">
                <div className="studio-pack-meta">
                  <span>{pagesLabel}</span>
                  <div className="studio-price-stack is-right">
                    <strong>{onSale && PRODUCTS[pack.id] ? formatPrice(PRODUCTS[pack.id], my) : formatPackPrice(pack, lang)}</strong>
                  </div>
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <div className="studio-pack-actions">
                  <button
                    type="button"
                    className="studio-pack-preview-btn"
                    onClick={openPackPreview}
                  >
                    <Eye size={14} />
                    {tr('look_inside')}
                  </button>
                  <button
                    type="button"
                    className="studio-pack-code-btn"
                    onClick={() => window.dispatchEvent(new Event('trendy-open-unlock'))}
                  >
                    <KeyRound />
                    {tr('packs_have_code')}
                  </button>
                </div>
                {onSale && PRODUCTS[pack.id] && !isClub && <BuyPanel compact products={[pack.id]} lang={uiLang} />}
                {LIVE_CHECKOUT && !onSale && <p>{my ? 'ဤစာအုပ်ကို မရောင်းသေးပါ။ နမူနာကို အခမဲ့ကြည့်နိုင်ပါသည်။' : 'Not on sale yet. The free sample and existing codes work.'}</p>}
              </div>
            </article>
          );
        })}
      </div>

      <form className="studio-feedback-card" onSubmit={handleFeedbackSubmit}>
        <div className="studio-feedback-head">
          <div>
            <strong>{tr('fb_title')}</strong>
            <p>{tr('fb_sub')}</p>
          </div>
          <div className="studio-stars" role="group" aria-label={my ? 'ကြယ်အဆင့်' : 'Rating out of 5'}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} stars`}
                aria-pressed={fbRating >= n}
                onClick={() => setFbRating(n)}
              >
                <Star />
              </button>
            ))}
          </div>
        </div>
        <div className="studio-feedback-row">
          <select value={fbService} onChange={e => setFbService(e.target.value)} aria-label={my ? 'ဝန်ဆောင်မှု' : 'Service'}>
            {FEEDBACK_SERVICES.map(s => (
              <option key={s.id} value={s.id}>
                {s.emoji} {my ? s.my : s.en}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={fbName}
            onChange={e => setFbName(e.target.value)}
            placeholder={tr('fb_name_ph')}
            maxLength={60}
          />
          <input
            type="text"
            value={fbComment}
            onChange={e => setFbComment(e.target.value)}
            placeholder={tr('fb_comment_ph')}
            maxLength={400}
          />
          <button type="submit" disabled={fbBusy}>
            {fbBusy ? tr('fb_sending') : tr('fb_send')}
          </button>
        </div>
        {fbStatus && (
          <p className={fbStatus.ok ? 'studio-feedback-ok' : 'studio-unlock-error'} role="status">
            {fbStatus.text}
          </p>
        )}
      </form>

      <BookPreviewModal
        key={previewPack?.id || 'none'}
        book={previewPack}
        lang={lang}
        isNativeMobile={isNativeMobile}
        onClose={() => setPreviewPack(null)}
      />
    </section>
  );
}
