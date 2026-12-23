import { useEffect, useState } from 'react';
import {
  ArrowRight, Check, Copy, Crown, Download, Eye, FileText, KeyRound, LockOpen, Send, ShieldCheck, Sparkles, Star, X,
} from 'lucide-react';
import BookPreviewModal from './BookPreviewModal.jsx';
import TrendyInvoiceModal from '../components/TrendyInvoiceModal.jsx';
import { toMyanmarDigits } from './catalog.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';
import { openNativeTranslateWeb, saveUrlFile } from '../services/nativeDownload.js';
import { readSavedTranslateCode } from '../translate/translateApi.js';
import {
  useClubAccess,
  isSessionValid,
  saveClubSession,
} from '../services/clubAccess.js';
import {
  buildServiceTelegramUrl,
  buildServiceWhatsAppUrl,
  buildTelegramPrefillUrl,
  CLUB_PLANS,
  FALLBACK_PAID_PACKS,
  fetchPaidPacks,
  formatPackPrice,
  packPaymentPrice,
  formatServiceTelegramMessage,
  generatePackOrderRef,
  PAYMENT_METHODS,
  redeemPackCode,
  STUDIO_SERVICES,
  submitServiceTelegramAlert,
  submitStudioFeedback,
  verifyStripePackSession,
} from './paidPacks.js';

const SERVICE_OPTIONS = [
  STUDIO_SERVICES.club_subscription,
  STUDIO_SERVICES.paid_pack,
  STUDIO_SERVICES.story_books,
  STUDIO_SERVICES.painting,
  STUDIO_SERVICES.birthday_card,
];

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
  const { isClub, isLaunchPass, session, lastCode, autoUnlockState, signOutClub } = useClubAccess();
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

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedPack, setSelectedPack] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(CLUB_PLANS[0]);
  const [serviceType, setServiceType] = useState('club_subscription');
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].id);
  const [customerDemand, setCustomerDemand] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [fbService, setFbService] = useState('club_subscription');
  const [fbRating, setFbRating] = useState(5);
  const [fbName, setFbName] = useState('');
  const [fbComment, setFbComment] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbStatus, setFbStatus] = useState(null);
  const [previewPack, setPreviewPack] = useState(null);
  const [invoiceData, setInvoiceData] = useState(null);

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
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const packId = params.get('pack_id') || '';
    const planId = params.get('plan_id') || '';
    if (!sessionId || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) return;

    let active = true;
    setUnlockOpen(true);
    setBusy(true);
    setError('');

    // Let React discard a superseded mount before consuming a checkout session.
    Promise.resolve().then(() => active && verifyStripePackSession(sessionId, packId, planId))
      .then((result) => {
        if (!active) return;
        const memberCode = result.memberCode || result.membership?.memberCode;
        if (result.membership) {
          if (!memberCode?.startsWith('CLUB-') || !isSessionValid({ ...result.membership, memberCode })) {
            throw new Error(my ? 'VIP အဖွဲ့ဝင်ကုဒ်ကို အတည်မပြုနိုင်ပါ။' : 'Could not confirm an active VIP membership. Contact support before paying again.');
          }
          setCode(memberCode);
          saveClubSession(result.membership, memberCode);
        } else if (!result.downloadUrl) {
          throw new Error(my ? 'ဒေါင်းလုဒ်လင့်ခ် မရရှိပါ။' : 'Download unavailable. Contact support before paying again.');
        }
        setUnlocked(result);
        if (result.unlockCode) setCode(result.unlockCode);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('session_id');
        cleanUrl.searchParams.delete('pack_id');
        cleanUrl.searchParams.delete('plan_id');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
        requestAnimationFrame(() => {
          const target = result.membership ? '.studio-club-active-bar' : '#pack-unlock-code';
          document.querySelector(target)?.scrollIntoView({ block: 'center' });
        });
        if (result.membership && !Array.isArray(result.packs)) {
          return redeemPackCode(memberCode).then(downloads => {
            if (active) setUnlocked(downloads);
          }).catch(() => {
            if (active) setError(my ? 'VIP ဖွင့်ပြီးပါပြီ။ PDF အတွက် ကုဒ်ကို ပြန်ထည့်ပါ။' : 'VIP is active. Enter your code again to refresh PDF links.');
          });
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, [my]);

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

  function openOrderSheet({ pack = null, plan = null, defaultService = 'club_subscription' } = {}) {
    if (orderBusy) return;
    setCustomerDemand('');
    setPaymentMethod(PAYMENT_METHODS[0].id);
    setSelectedPack(pack);
    if (plan) setSelectedPlan(plan);
    setServiceType(defaultService);
    setSheetOpen(true);
    requestAnimationFrame(() => document.querySelector('.studio-order-sheet')?.scrollIntoView({ block: 'center' }));
    setOrderResult(null);
    setCopiedSummary(false);
  }

  async function handleOrderSubmit(event) {
    event.preventDefault();
    if (orderBusy || orderResult || !buyerContact.trim() || (serviceType === 'paid_pack' && !selectedPack)) return;

    const activeService = STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.club_subscription;
    const isClubOrder = activeService.id === 'club_subscription';
    const isPackOrder = activeService.id === 'paid_pack' && selectedPack;
    const orderRef = generatePackOrderRef(isClubOrder ? 'CLUB' : isPackOrder ? 'PACK' : 'TRN');

    let itemTitle = my ? `${activeService.my} (${activeService.en})` : activeService.en;
    let itemId = activeService.id;
    let itemDetail = '';
    let priceLabel = '';

    if (isClubOrder && selectedPlan) {
      itemTitle = my ? selectedPlan.titleMy : selectedPlan.titleEn;
      itemId = selectedPlan.id;
      itemDetail = 'Birthday Cards VIP + Story Books + All Painting Packs';
      priceLabel = my ? selectedPlan.priceMy : selectedPlan.priceEn;
    } else if (isPackOrder) {
      itemTitle = my ? (selectedPack.title_my || selectedPack.title_en) : (selectedPack.title_en || selectedPack.title_my);
      itemId = selectedPack.id;
      itemDetail = `${selectedPack.page_count} A4 pages`;
      priceLabel = packPaymentPrice(selectedPack, paymentMethod, lang);
    }

    const messagePayload = {
      orderRef,
      serviceType: activeService.id,
      itemTitle,
      itemId,
      itemDetail,
      priceLabel,
      buyerName: buyerName.trim() || (my ? 'မိဘ / ဝယ်သူ' : 'Parent / Shopper'),
      buyerContact: buyerContact.trim() || 'Not provided',
      paymentMethod,
      customerDemand: customerDemand.trim() || (
        isClubOrder
          ? (my ? `${itemTitle} အဖွဲ့ဝင်ဖြစ်လိုပါသည်` : `Join ${selectedPlan.titleEn}`)
          : isPackOrder
            ? (my ? itemTitle + ' PDF မှာယူလိုပါသည်' : 'One-time purchase: ' + itemTitle)
            : (my ? `${activeService.my} ဝန်ဆောင်မှု စုံစမ်း/မှာယူလိုပါသည်` : `Interested in ${activeService.en}`)
      ),
      lang,
    };

    const summaryText = formatServiceTelegramMessage(messagePayload);
    const telegramUrl = buildTelegramPrefillUrl(summaryText);

    setOrderBusy(true);
    const alertRes = await submitServiceTelegramAlert({
      ...messagePayload,
      pageCount: isPackOrder ? selectedPack.page_count : undefined,
    });
    setOrderBusy(false);

    setOrderResult({
      orderRef,
      notified: alertRes.ok,
      serviceLabel: my ? activeService.my : activeService.en,
      summaryText,
      telegramUrl,
    });

    requestAnimationFrame(() => document.querySelector('.studio-order-confirm')?.scrollIntoView({ block: 'center' }));
  }

  async function copyOrderMessage() {
    if (!orderResult?.summaryText || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(orderResult.summaryText);
      setCopiedSummary(true);
    } catch {
      setCopiedSummary(false);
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

  const sheetTitle = serviceType === 'club_subscription' && selectedPlan
    ? (my ? selectedPlan.titleMy : selectedPlan.titleEn)
    : selectedPack && serviceType === 'paid_pack'
      ? (my ? selectedPack.title_my : selectedPack.title_en)
      : (my
        ? `${(STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.club_subscription).my} စုံစမ်း / မှာယူမှု`
        : `${(STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.club_subscription).en} Inquiry`);

  const isNativeMobile = import.meta.env.VITE_MOBILE_APP === '1';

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

  async function handlePdfDownload(e, pack, url) {
    const packId = pack?.id || 'trendy-pack';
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

  const vipCard = (
    <div className="studio-mobile-vip-card">
      <div className="studio-mobile-vip-head">
        <span className="studio-mobile-vip-icon" aria-hidden="true">
          <Crown size={20} />
        </span>
        <div className="studio-mobile-vip-copy">
          <h2>
            {isLaunchPass
              ? (my ? 'အခမဲ့ ၂ လ Launch Pass ဖွင့်ပြီးပါပြီ' : 'Free 2-Month Pass Active')
              : isClub
                ? tr('vip_active_title')
                : (isNativeMobile
                  ? (my ? 'အခမဲ့ ၂ လ စမ်းသပ်ခွင့်' : 'Free 2-Month Launch Pass')
                  : 'Trendy Club VIP')}
          </h2>
          <p>
            {isLaunchPass
              ? `${session?.renewsAt ? `${my ? 'သက်တမ်းကုန်ရက်' : 'Ends'} ${session.renewsAt.slice(0, 10)} · ` : ''}${my ? 'ပုံ ၇၉ · ပုံပြင် ၃၅ · MP4 ဗီဒီယို အားလုံးဖွင့်ပြီး' : 'All 79 pics · 35 stories · HD MP4 unlocked'}`
              : isClub
                ? `${session?.memberCode ? `${session.memberCode}` : (my ? 'အကန့်အသတ်မရှိ သုံးနိုင်ပါပြီ' : 'All studios unlocked')}${session?.renewsAt ? ` · ${session.renewsAt.slice(0, 10)}` : ''}`
                : tr('vip_card_sub')}
          </p>
        </div>
      </div>

      {autoUnlockState?.status && autoUnlockState.status !== 'idle' && (
        <p className={autoUnlockState.status === 'error' ? 'studio-unlock-error' : 'studio-mobile-vip-status'} role="status">
          {autoUnlockState.status === 'unlocking' && (my ? 'VIP ဖွင့်နေပါသည်…' : 'Activating VIP…')}
          {autoUnlockState.status === 'unlocked' && (my ? 'VIP ဖွင့်ပြီးပါပြီ!' : 'VIP unlocked!')}
          {autoUnlockState.status === 'error' && autoUnlockState.error}
        </p>
      )}

      {isClub && !isLaunchPass ? (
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

      {unlockOpen && (!isClub || isLaunchPass) && mobileTab === 'code' && (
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
              placeholder={lastCode || 'CLUB-XXXX-XXXX'}
              autoComplete="off"
              spellCheck="false"
              aria-label="VIP access code"
            />
            <button type="submit" disabled={busy}>
              <LockOpen size={16} />
              {busy ? '…' : tr('vip_unlock')}
            </button>
          </div>
          {error && <p className="studio-unlock-error" role="alert">{error}</p>}
        </form>
      )}
      {unlockOpen && (!isClub || isLaunchPass) && mobileTab === 'register' && (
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
              const platform = isNativeMobile
                ? (/Android/i.test(navigator.userAgent || '') ? 'android' : 'ios')
                : 'web';
              const res = await fetch('https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-vip-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  buyerEmail: email,
                  memberName: regName.trim() || 'Trendy Family',
                  platform,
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
                text: isNativeMobile
                  ? (my
                    ? `✅ မှတ်ပုံတင်ပြီးပါပြီ (${data.requestRef || 'OK'}) — အခမဲ့ ဖွင့်ခွင့်ကုဒ်ကို ${email} သို့ အီးမေးလ်ဖြင့် ပို့ပေးပါမည်။`
                    : `✅ Registered (${data.requestRef || 'OK'}) — your free unlock code will be emailed to ${email}.`)
                  : (my
                    ? `✅ မှတ်ပုံတင်ပြီးပါပြီ (${data.requestRef || 'OK'}) — အတည်ပြုပြီးပါက VIP ကုဒ်ကို ${email} သို့ အလိုအလျောက် ပို့ပေးပါမည်။`
                    : `✅ Registered (${data.requestRef || 'OK'}) — your VIP code will be emailed to ${email} once confirmed.`),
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
          {regStatus && (
            <p className={regStatus.ok ? 'studio-mobile-vip-status' : 'studio-unlock-error'} role="status">
              {regStatus.text}
            </p>
          )}
        </form>
      )}

      {!isClub && (
        <p className="studio-mobile-vip-note">
          {isNativeMobile
            ? tr('vip_note_mobile')
            : tr('vip_note_web')}
        </p>
      )}

      {!isNativeMobile && !isClub && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 8,
            marginTop: 12,
          }}
          data-testid="web-stripe-vip-buttons"
        >
          {CLUB_PLANS.filter((p) => p.stripePaymentLink).map((plan) => (
            <a
              key={plan.id}
              href={plan.stripePaymentLink}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                minHeight: 42,
                padding: '8px 12px',
                borderRadius: 12,
                background: plan.id === 'club-yearly' ? 'linear-gradient(135deg, #fde68a, #f59e0b)' : 'rgba(255, 255, 255, 0.14)',
                color: plan.id === 'club-yearly' ? '#0b241d' : '#fef9c3',
                border: plan.id === 'club-yearly' ? '0' : '1px solid rgba(253, 230, 138, 0.4)',
                fontWeight: 800,
                fontSize: 12.5,
                textDecoration: 'none',
                textAlign: 'center',
              }}
            >
              {plan.id === 'club-yearly'
                ? (my ? 'နှစ်စဉ် VIP · 1,190 THB' : 'Yearly VIP · ฿1,190/yr')
                : (my ? 'လစဉ် VIP · 149 THB' : 'Monthly VIP · ฿149/mo')}
              <ArrowRight size={14} />
            </a>
          ))}
        </div>
      )}

      {isClub && error && <p className="studio-unlock-error" role="alert">{error}</p>}

      {unlocked?.membership && Array.isArray(unlocked.packs) && unlocked.packs.length > 0 && (
        <div className="studio-mobile-vip-pdfs" role="region" aria-label={my ? 'ဖွင့်ပြီး PDF စာအုပ်များ' : 'Unlocked PDF Downloads'}>
          <small>
            {my ? 'VIP PDF ဒေါင်းလုဒ်လင့်ခ်များ (၅ မိနစ် အသုံးပြုနိုင်)' : 'VIP PDF Downloads (valid 5 min)'}
          </small>
          {unlocked.packs.map((entry) => {
            const p = entry.pack || {};
            const title = p[my ? 'title_my' : 'title_en'] || p.title_en || p.id;
            const saving = pdfSavingId === p.id;
            return (
              <div key={p.id} className="studio-mobile-vip-pdf-row">
                <span>{title}</span>
                <a
                  href={entry.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  download
                  onClick={(e) => handlePdfDownload(e, p, entry.downloadUrl)}
                >
                  <Download size={14} />
                  {saving ? '…' : (my ? 'PDF သိမ်းမည်' : 'Save PDF')}
                </a>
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
            <a
              href={unlocked.downloadUrl}
              target="_blank"
              rel="noreferrer"
              download
              onClick={(e) => handlePdfDownload(e, unlocked.pack, unlocked.downloadUrl)}
            >
              <Download size={14} />
              {pdfSavingId === unlocked.pack?.id ? '…' : (my ? 'PDF သိမ်းမည်' : 'Save PDF')}
            </a>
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
      <div className="studio-collector-banner" hidden>
        <div className="studio-collector-head">
          <div className="studio-collector-title">
            <span className="studio-gold-pill">
              <Crown />
              {my ? 'TRENDY STUDIO CLUB · ALL-ACCESS VIP' : 'TRENDY STUDIO CLUB · ALL-ACCESS VIP'}
            </span>
            <h2>
              <Sparkles />
              {my ? 'မွေးနေ့ကတ် + ပုံပြင် + ဆေးခြယ် အားလုံးသုံးခွင့်' : 'All-in-One Creative Membership'}
            </h2>
            <p className="studio-perks-line">
              {my
                ? 'VIP တွင် မွေးနေ့ကတ်၊ ပုံပြင်နှင့် လက်ရှိ PDF စာအုပ်များ ပါဝင်သည်။ ဘာသာပြန် မိနစ်များ သီးခြားဖြစ်သည်။'
                : 'VIP includes birthday card features, storybooks and available print books. Live Translate minutes are separate.'}
            </p>
          </div>
          <div className="studio-banner-actions">
            <button
              type="button"
              className="studio-ask-toggle"
              onClick={() => openOrderSheet({ defaultService: 'club_subscription', plan: selectedPlan })}
            >
              <Send />
              {my ? 'ဝန်ဆောင်မှု စုံစမ်းမည်' : 'Ask about services'}
            </button>
            <button
              type="button"
              className="studio-unlock-toggle"
              onClick={() => {
                setUnlockOpen(open => !open);
                setError('');
              }}
            >
              <KeyRound />
              {my ? 'ကုဒ်ဖြင့်ဖွင့်မည်' : 'Unlock with code'}
            </button>
          </div>
        </div>

        {autoUnlockState?.status && autoUnlockState.status !== 'idle' && (
          <div
            className={autoUnlockState.status === 'error' ? 'studio-unlock-error-bar' : 'studio-club-active-bar'}
            data-testid="vip-auto-unlock-status"
            role="status"
          >
            <span>
              {autoUnlockState.status === 'unlocking' && (my ? '⏳ VIP အဖွဲ့ဝင် ဖွင့်နေပါသည်...' : '⏳ Activating your 1-tap VIP link...')}
              {autoUnlockState.status === 'unlocked' && (my ? '✅ VIP အဖွဲ့ဝင် အလိုအလျောက် ဖွင့်ပြီးပါပြီ!' : 'VIP unlocked! Enjoy all paintings, storybooks, birthday videos and custom books.')}
              {autoUnlockState.status === 'error' && autoUnlockState.error}
            </span>
          </div>
        )}

        {isClub && (
          <div className="studio-club-active-bar" role="status">
            <span>
              🌟 {my ? 'Club VIP အဖွဲ့ဝင် အသုံးပြုခွင့် ဖွင့်ပြီးပါပြီ' : 'Club VIP Active'}
              {session?.memberCode ? ` · ${session.memberCode}` : ''}
              {session?.renewsAt ? ` · ${session.renewsAt.slice(0, 10)}` : ''}
            </span>
            <div className="studio-club-bar-actions">
              {session?.memberCode && (
                <button
                  type="button"
                  onClick={() => {
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(session.memberCode).then(() => setCopiedClubCode(true)).catch(() => {});
                    }
                  }}
                >
                  {copiedClubCode ? (my ? 'ကူးယူပြီး' : 'Code Copied') : (my ? 'VIP ကုဒ်ကူးမည်' : 'Copy My VIP Code')}
                </button>
              )}
              {session?.memberCode && (
                <button type="button" onClick={() => {
                  signOutClub();
                  setUnlocked(null);
                  setCode('');
                  setCopiedClubCode(false);
                }}>
                  {tr('vip_sign_out')}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="studio-club-trio">
          <span>🎂 {my ? 'မွေးနေ့ကတ် VIP + စိတ်ကြိုက်' : 'Birthday Cards VIP'}</span>
          <span>📚 {my ? 'နှစ်ဘာသာ ပုံပြင်စာအုပ်များ' : 'Bilingual Story Books'}</span>
          <span>🎨 {my ? 'အထူး A4 ဆေးခြယ်စာအုပ်အားလုံး' : 'All Deluxe Painting PDFs'}</span>
        </div>

        <div className="studio-club-plans">
          {CLUB_PLANS.map((plan) => (
            <div key={plan.id} className="studio-club-plan">
              <span className="studio-plan-badge">{my ? plan.badgeMy : plan.badgeEn}</span>
              <h3>{my ? plan.titleMy : plan.titleEn}</h3>
              <strong>{my ? plan.priceMy : plan.priceEn}</strong>
              <small>{my ? plan.noteMy : plan.noteEn}</small>
              <button
                type="button"
                onClick={() => openOrderSheet({ plan, defaultService: 'club_subscription' })}
              >
                {my ? 'Trendy Club ဝင်မည်' : 'Join Trendy Club'} <ArrowRight />
              </button>
            </div>
          ))}
        </div>

        <div className="studio-trust-grid">
          <div>
            <ShieldCheck />
            <span>{my ? 'ကလေးနာမည်နှင့် ဓာတ်ပုံ ဖုန်းထဲတွင်သာ သိမ်းသည်' : '100% private on-device child names & photos'}</span>
          </div>
          <div>
            <ShieldCheck />
            <span>{my ? '၇ ရက် စိတ်ကျေနပ်မှု အာမခံ · အချိန်မရွေး ပယ်ဖျက်နိုင်' : '7-day satisfaction promise · Cancel anytime'}</span>
          </div>
        </div>
        <div className="studio-unlock-jump-row">
          <button
            type="button"
            className="studio-unlock-jump-btn"
            onClick={() => window.dispatchEvent(new Event('trendy-open-unlock'))}
          >
            <LockOpen size={16} />
            {my ? 'VIP ကုဒ်ရှိပြီးသားလား? အောက်တွင် ဖွင့်ပါ ↓' : 'Already have a VIP code? Unlock below ↓'}
          </button>
          <a
            href="#print-packs"
            className="studio-print-jump-btn"
            onClick={(e) => {
              e.preventDefault();
              window.history.replaceState(null, '', '#print-packs');
              document.getElementById('print-packs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            {my ? 'တစ်အုပ်ချင်း ဝယ်ယူရန် ↓' : 'Buy a single book ↓'}
          </a>
        </div>
      </div>

      {false && unlockOpen && (
        <form id="vip-unlock-legacy" className="studio-unlock-form" onSubmit={handleRedeem}>
          <label htmlFor="pack-unlock-code-legacy">
            {my
              ? 'တစ်အုပ်အတွက် TRN- ကုဒ်၊ VIP အဖွဲ့ဝင်အတွက် CLUB- ကုဒ် ထည့်ပါ။'
              : 'Enter a TRN- code for one book or a CLUB- code for VIP access.'}
          </label>
          {!isClub && lastCode && (
            <button
              type="button"
              className="studio-reunlock-btn"
              disabled={busy}
              onClick={async () => {
                setCode(lastCode);
                setBusy(true);
                setError('');
                try {
                  const result = await redeemPackCode(lastCode);
                  setUnlocked(result);
                  if (result?.membership) saveClubSession(result.membership, lastCode);
                } catch (err) {
                  setError(err.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {my ? `⚡ ပြန်ဖွင့်မည် · ${lastCode}` : `⚡ Quick Re-unlock · ${lastCode}`}
            </button>
          )}
          <div className="studio-unlock-row">
            <input
              id="pack-unlock-code-legacy"
              type="text"
              value={code}
              onChange={e => {
                setCode(e.target.value.toUpperCase());
                setUnlocked(null);
                setError('');
              }}
              disabled={busy}
              placeholder={lastCode || 'CLUB-XXXX-XXXX (or TRN- for single PDF)'}
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" disabled={busy}>
              <LockOpen />
              {busy
                ? (my ? 'စစ်ဆေးနေသည်...' : 'Checking...')
                : (my ? 'ဖွင့်မည်' : 'Unlock')}
            </button>
          </div>
          {error && <p className="studio-unlock-error" role="alert">{error}</p>}

          <p className="studio-unlock-help">
            <a
              href={buildServiceTelegramUrl({
                serviceType: 'club_subscription',
                itemId: 'vip-recovery',
                itemTitle: 'VIP Code Recovery',
                customerDemand: 'I already paid for Club VIP and cleared my browser / lost my code. Please resend my 1-tap VIP link.',
                lang,
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              {my
                ? 'ငွေလွှဲပြီးသား (သို့) Browser ဖျက်မိ၍ ကုဒ်ပျောက်နေပါသလား? Telegram မှ ပြန်တောင်းမည်'
                : 'Already paid or cleared browser? Recover your 1-tap VIP link on Telegram →'}
            </a>
            {' · '}
            <a
              href={buildServiceWhatsAppUrl({
                serviceType: 'club_subscription',
                itemId: 'vip-recovery',
                itemTitle: 'VIP Code Recovery',
                customerDemand: 'I already paid for Club VIP and cleared my browser / lost my code. Please resend my 1-tap VIP link.',
                lang,
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              {my ? '💬 WhatsApp မှ ဆက်သွယ်မည်' : 'WhatsApp Business →'}
            </a>
          </p>

          {isClub && unlocked?.membership && Array.isArray(unlocked.packs) && (
            <div className="studio-unlock-club-list">
              <p className="studio-unlock-member-meta">
                🌟 {my ? 'VIP အဖွဲ့ဝင် အတည်ပြုပြီး' : 'Active Club Member'} · {unlocked.membership.planId}
                {unlocked.membership.renewsAt
                  ? ` · ${my ? 'သက်တမ်း' : 'Renews'} ${unlocked.membership.renewsAt.slice(0, 10)}`
                  : ''}
              </p>
              {unlocked.packs.map((entry) => (
                <div key={entry.pack.id} className="studio-unlock-ready">
                  <span>{entry.pack?.[my ? 'title_my' : 'title_en'] || entry.pack.id}</span>
                  <a href={entry.downloadUrl} target="_blank" rel="noreferrer" download>
                    <Download />
                    {my ? 'PDF ဒေါင်းလုဒ် (၅ မိနစ်)' : 'Download PDF (5 min)'}
                  </a>
                </div>
              ))}
            </div>
          )}

          {unlocked && !unlocked.membership && unlocked.downloadUrl && (
            <div className="studio-unlock-ready">
              <span>
                {unlocked.pack?.[my ? 'title_my' : 'title_en'] || 'Deluxe Pack'}
                {unlocked.unlockCode ? ` · ${unlocked.unlockCode}` : ''}
                {Number.isFinite(unlocked.remainingDownloads)
                  ? ` (${my ? `ကျန် ${toMyanmarDigits(unlocked.remainingDownloads)} ကြိမ်` : `${unlocked.remainingDownloads} downloads left`})`
                  : ''}
              </span>
              <a href={unlocked.downloadUrl} target="_blank" rel="noreferrer" download>
                <Download />
                {my ? 'PDF ဒေါင်းလုဒ်ဆွဲမည် (၅ မိနစ်)' : 'Download PDF (5 min link)'}
              </a>
            </div>
          )}
        </form>
      )}

      {sheetOpen && (
        <form className="studio-order-sheet" onSubmit={handleOrderSubmit}>
          <div className="studio-order-sheet-head">
            <div>
              <span className="studio-gold-pill">
                {my ? 'မှာယူရန် စုံစမ်းမည်' : 'Order request'}
              </span>
              <h3>{sheetTitle}</h3>
              {serviceType === 'club_subscription' && selectedPlan && (
                <p>{my ? selectedPlan.priceMy : selectedPlan.priceEn}</p>
              )}
              {selectedPack && serviceType === 'paid_pack' && (
                <p>
                  {my
                    ? `${toMyanmarDigits(selectedPack.page_count)} မျက်နှာ A4 · ${packPaymentPrice(selectedPack, paymentMethod, lang)}`
                    : `${selectedPack.page_count} A4 pages · ${packPaymentPrice(selectedPack, paymentMethod, lang)}`}
                </p>
              )}
            </div>
            <button
              type="button"
              className="studio-order-close"
              disabled={orderBusy}
              aria-label={my ? 'ပိတ်မည်' : 'Close order form'}
              onClick={() => {
                setSheetOpen(false);
                setOrderResult(null);
              }}
            >
              <X />
            </button>
          </div>

          {!orderResult && <fieldset className="studio-order-fields" disabled={orderBusy}>
          {serviceType !== 'paid_pack' && <div className="studio-service-selector">
            <span>{my ? 'စိတ်ဝင်စားသည့် ဝန်ဆောင်မှု' : 'Service Interested In'}</span>
            <div className="studio-service-pills" role="group" aria-label={my ? 'ဝန်ဆောင်မှု ရွေးရန်' : 'Choose service'}>
              {SERVICE_OPTIONS.filter(s => s.id !== 'paid_pack' || packs.length).map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  aria-pressed={serviceType === svc.id}
                  onClick={() => {
                    setServiceType(svc.id);
                    if (svc.id === 'paid_pack') setPaymentMethod(PAYMENT_METHODS[0].id);
                    if (svc.id !== serviceType) setCustomerDemand('');
                    if (svc.id === 'paid_pack' && !selectedPack) {
                      setSelectedPack(packs[0] || null);
                    }
                  }}
                >
                  {svc.emoji} {my ? svc.my : svc.en}
                </button>
              ))}
            </div>
          </div>}

          <div className="studio-order-grid">
            {serviceType === 'paid_pack' && (
              <label className="studio-order-demand">
                <span>{my ? 'စာအုပ်' : 'Book'}</span>
                <select value={selectedPack?.id || ''} onChange={e => {
                  setSelectedPack(packs.find(p => p.id === e.target.value));
                  setCustomerDemand('');
                }}>
                  {packs.map(p => <option key={p.id} value={p.id}>{my ? p.title_my : p.title_en}</option>)}
                </select>
              </label>
            )}
            <label>
              <span>{my ? 'သင့်အမည်' : 'Your Name'}</span>
              <input
                type="text"
                value={buyerName}
                onChange={e => setBuyerName(e.target.value)}
                placeholder={my ? 'ဥပမာ - မေသူ / Kyaw' : 'e.g. May / Alex'}
                maxLength={60}
              />
            </label>
            <label>
              <span>{my ? 'လူကြီး၏ Telegram @username သို့မဟုတ် ဖုန်း (လိုအပ်ပါသည်)' : 'Adult’s Telegram username or phone (required)'}</span>
              <input
                type="text"
                value={buyerContact}
                required
                pattern=".*\S.*"
                onChange={e => setBuyerContact(e.target.value)}
                placeholder={my ? '@username သို့မဟုတ် 09...' : '@username or +61/+66/+95...'}
                maxLength={60}
              />
            </label>
            <label>
              <span>{my ? 'ငွေပေးချေမှုနည်းလမ်း' : 'Payment Method'}</span>
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                {PAYMENT_METHODS.filter(method => serviceType !== 'paid_pack' || method.currency).map(method => (
                  <option key={method.id} value={method.id}>
                    {my ? method.my : method.en}
                  </option>
                ))}
              </select>
            </label>
            <label className="studio-order-demand">
              <span>{my ? 'မှတ်ချက် (ထည့်လိုပါက)' : 'Note (optional)'}</span>
              <textarea
                rows={2}
                value={customerDemand}
                onChange={e => setCustomerDemand(e.target.value)}
                maxLength={240}
              />
            </label>
          </div>

          {serviceType === 'paid_pack' && selectedPack && <strong aria-live="polite">
            {my ? 'တစ်ကြိမ်သာ ပေးချေရမည့်ငွေ: ' : 'One-time price: '}
            {packPaymentPrice(selectedPack, paymentMethod, lang)}
          </strong>}
          <p>{my ? 'ဤအဆင့်တွင် ငွေမဖြတ်ပါ။ Telegram မှ ငွေပေးချေနည်းကို အတည်ပြုပြီးမှ ပေးချေပါ။' : 'No charge now. Confirm payment details with Trendy on Telegram first.'}</p>
          {serviceType === 'paid_pack' && <p>{my
            ? 'ငွေလက်ခံပြီးပါက PDF အတွက် TRN- ကုဒ်ကို Telegram မှ ပို့ပေးပါမည်။'
            : 'After payment is confirmed, Trendy will send your TRN- download code on Telegram.'}</p>}
          <div className="studio-order-submit-row">
            <button type="submit" className="studio-order-submit" disabled={orderBusy}>
              <Send />
              {orderBusy
                ? (my ? 'ပေးပို့နေသည်...' : 'Sending request...')
                : (my ? 'မှာယူရန် တောင်းဆိုမည်' : 'Send order request')}
            </button>
          </div>
          </fieldset>}

          {orderResult && (
            <div className="studio-order-confirm" role="status">
              <p>
                {orderResult.notified
                  ? (my
                    ? `မှာယူမှု ${orderResult.orderRef} ပို့ပြီးပါပြီ။ ငွေမပေးချေရသေးပါ။ ပြန်လည်ဆက်သွယ်ရန် စောင့်ပါ။`
                    : `Request ${orderResult.orderRef} sent. No payment taken. Wait for Trendy to contact you.`)
                  : (my
                    ? `ပေးပို့မှုကို အတည်မပြုနိုင်ပါ။ ငွေမဖြတ်ပါ။ Telegram မှ ${orderResult.orderRef} ဖြင့် စုံစမ်းပါ။`
                    : `Delivery unconfirmed. No payment taken. Contact Trendy on Telegram with reference ${orderResult.orderRef}.`)}
              </p>
              {!orderResult.notified && <div className="studio-order-confirm-actions">
                <a href={orderResult.telegramUrl} target="_blank" rel="noreferrer">
                  <Send />
                  {my ? 'Telegram ချတ်ဖွင့်မည်' : 'Open Telegram Chat'}
                </a>
                <button type="button" onClick={copyOrderMessage}>
                  {copiedSummary ? <Check /> : <Copy />}
                  {copiedSummary
                    ? (my ? 'ကူးယူပြီးပါပြီ' : 'Copied')
                    : (my ? 'မှာယူမှုစာ ကူးယူမည်' : 'Copy Order Message')}
                </button>
              </div>}
              <div className="studio-order-confirm-actions" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  data-testid="order-view-invoice-btn"
                  onClick={() => {
                    const pack = serviceType === 'paid_pack' ? selectedPack : null;
                    const plan = serviceType === 'club_subscription' ? selectedPlan : null;
                    const isThb = /THB/i.test(paymentMethod);
                    const isAud = /AUD/i.test(paymentMethod);
                    const currency = isThb ? 'THB' : isAud ? 'AUD' : 'MMK';
                    const unitPrice = pack
                      ? (currency === 'THB' ? pack.price_thb : currency === 'AUD' ? (pack.price_aud_cents || 199) / 100 : pack.price_mmk)
                      : plan
                        ? (plan.id === 'club-yearly' ? (currency === 'THB' ? 1190 : currency === 'AUD' ? 39.9 : 120000) : (currency === 'THB' ? 149 : currency === 'AUD' ? 4.99 : 15000))
                        : 15000;
                    const itemDesc = pack ? (my ? pack.title_my : pack.title_en) : plan ? (my ? plan.titleMy : plan.titleEn) : 'Trendy Studio Service';
                    setInvoiceData({
                      invoiceNumber: `INV-${orderResult.orderRef}`,
                      status: 'pending',
                      currency,
                      lang: uiLang,
                      customerName: buyerName,
                      customerContact: buyerContact,
                      paymentMethod,
                      referenceCode: orderResult.orderRef,
                      items: [{ id: 'item-1', description: itemDesc, qty: 1, unitPrice: unitPrice || 0 }],
                    });
                  }}
                >
                  <FileText size={15} />
                  {my ? 'Trendy Invoice ကြည့်/သိမ်းမည်' : 'View / Save Trendy Invoice'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      <div id="print-packs" className="studio-single-packs-heading">
        <h3>{tr('packs_title')}</h3>
        <p>{tr('packs_sub1')}</p>
        <p>{tr('packs_sub2')}</p>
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
          const summary = shop
            ? (my ? 'မျက်နှာဖုံး ၃၀ နှင့် ဆေးခြယ်ပုံ ၇၉ ပုံ။ ပုံနှိပ်ထားသော စာအုပ်များကိုသာ ရောင်းချနိုင်သည်။ PDF ဖိုင်ကို ပြန်မရောင်းရပါ။' : '30 covers and 79 colouring sheets. Sell printed copies, not the digital PDF.')
            : (my ? 'မျက်နှာဖုံး ၁ ခု နှင့် ဆေးခြယ်ပုံ ၃၅ ပုံ။ အိမ်သုံးအတွက်သာ။' : 'One cover and 35 colouring sheets for personal use at home.');
          const pagesLabel = my
            ? `${toMyanmarDigits(pack.page_count)} မျက်နှာ A4`
            : `${pack.page_count} A4 pages`;
          const openPackPreview = () => setPreviewPack({
            id: pack.id,
            pack,
            title: pack.title_en,
            titleMy: pack.title_my,
            specs: shop
              ? ['109 A4 pages', '30 color covers + 79 B&W plates', 'Zero trim', 'Commercial print & sell']
              : ['36 A4 pages', '1 color cover + 35 B&W plates', 'Zero trim', 'Marker-safe single-sided'],
            note: shop
              ? (my
                ? 'ဤနမူနာတွင် FREE PREVIEW စာသား ပါရှိပါသည်။ လိုင်စင်ဝယ်ယူပြီးပါက အဆိုပါစာသား ဖယ်ရှားထားသည့် စာအုပ်အစုံ ရရှိမည်ဖြစ်ပြီး ပုံနှိပ်ရောင်းချခွင့် ရရှိပါမည်။'
                : 'These sample pages carry a FREE PREVIEW footer. The paid license removes it and grants rights to print and sell physical copies (not the digital PDF).')
              : (my
                ? 'ဤနမူနာသည် တကယ့် PDF စာအုပ်အတွင်းမှ တိုက်ရိုက် ထုတ်ပြထားသော စာမျက်နှာများ ဖြစ်ပါသည်။ အိမ်သုံးအတွက်သာ ဖြစ်ပါသည်။'
                : 'Real unedited pages straight from the downloadable PDF. Personal home use only.'),
            samplePdfHref: shop ? '/samples/shop-license-sample.pdf' : '/samples/cozy-cute-sample.pdf',
            samplePdfLabel: my ? 'နမူနာ ၄ မျက်နှာ PDF' : '4-Page Sample PDF',
            primaryLabel: my ? 'စာအုပ်မှာမည်' : 'Request This Book',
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
                    src={pack.cover_path || '/cover-cyber.jpg'}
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
                    <strong>{formatPackPrice(pack, lang)}</strong>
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
                  {pack.stripe_payment_link ? (
                    <a href={pack.stripe_payment_link} target="_blank" rel="noreferrer">
                      {tr('packs_pay_card')} <ArrowRight />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="studio-pack-order-btn"
                      onClick={() => openOrderSheet({ pack, defaultService: 'paid_pack' })}
                    >
                      {tr('packs_request')} <ArrowRight />
                    </button>
                  )}
                  <button
                    type="button"
                    className="studio-pack-code-btn"
                    onClick={() => window.dispatchEvent(new Event('trendy-open-unlock'))}
                  >
                    <KeyRound />
                    {tr('packs_have_code')}
                  </button>
                </div>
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
        onPrimaryAction={(b) => {
          setPreviewPack(null);
          if (b.pack?.stripe_payment_link) {
            window.open(b.pack.stripe_payment_link, '_blank', 'noreferrer');
          } else {
            openOrderSheet({ pack: b.pack, defaultService: 'paid_pack' });
          }
        }}
      />
      <TrendyInvoiceModal
        open={Boolean(invoiceData)}
        initialInvoice={invoiceData}
        editable={false}
        lang={uiLang}
        onClose={() => setInvoiceData(null)}
      />
    </section>
  );
}
