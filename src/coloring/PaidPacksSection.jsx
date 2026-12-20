import { useEffect, useState } from 'react';
import {
  ArrowRight, Check, Copy, Crown, Download, KeyRound, LockOpen, Send, ShieldCheck, Sparkles, Star, X,
} from 'lucide-react';
import { PICTURES, toMyanmarDigits } from './catalog.js';
import { gifts } from '../gift/offers.js';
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
  formatPackCompareAt,
  formatPackPrice,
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
  const my = lang === 'my';
  const { isClub, session, lastCode, autoUnlockState, signOutClub } = useClubAccess();
  const [packs, setPacks] = useState(FALLBACK_PAID_PACKS);
  const [copiedClubCode, setCopiedClubCode] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unlocked, setUnlocked] = useState(null);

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

  useEffect(() => {
    const openUnlock = () => {
      setUnlockOpen(true);
      setError('');
      setTimeout(() => {
        const box = document.getElementById('vip-unlock');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('pack-unlock-code')?.focus({ preventScroll: true });
      }, 100);
    };
    window.addEventListener('trendy-open-unlock', openUnlock);
    return () => window.removeEventListener('trendy-open-unlock', openUnlock);
  }, []);

  useEffect(() => {
    let active = true;
    const RETIRED_PACK_IDS = new Set(['future-worlds-deluxe', 'mega-bilingual-bundle']);
    fetchPaidPacks().then((rows) => {
      if (!active || !Array.isArray(rows)) return;
      const filtered = rows.filter((r) => r && !RETIRED_PACK_IDS.has(r.id));
      if (filtered.length > 0) setPacks(filtered);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const packId = params.get('pack_id') || '';
    if (!sessionId || !/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) return;

    let active = true;
    setUnlockOpen(true);
    setBusy(true);
    setError('');

    // Let React discard a superseded mount before consuming a checkout session.
    Promise.resolve().then(() => active && verifyStripePackSession(sessionId, packId))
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
    setSelectedPack(pack);
    if (plan) setSelectedPlan(plan);
    setServiceType(defaultService);
    setSheetOpen(true);
    setOrderResult(null);
    setCopiedSummary(false);
  }

  async function handleOrderSubmit(event) {
    event.preventDefault();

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
      priceLabel = formatPackPrice(selectedPack, lang);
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
            ? (my ? 'Collector Edition PDF မှာယူလိုပါသည်' : 'Standard Collector Edition PDF')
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

    window.open(telegramUrl, '_blank', 'noopener,noreferrer');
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

  return (
    <section id="packs" className="studio-packs-section" aria-label={my ? 'Trendy Studio Club နှင့် အထူးစာအုပ်များ' : 'Trendy Studio Club & Print Packs'}>
      <div className="studio-collector-banner">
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
                ? 'မွေးနေ့ဗီဒီယိုကတ် + နှစ်ဘာသာပုံပြင် + အထူး A4 ဆေးခြယ်စာအုပ်အားလုံး တစ်ခုတည်းဖြင့် ရယူပါ။'
                : 'Unlock all Birthday Card perks, Story Books, and every unreleased Collector Edition Painting PDF with one VIP pass.'}
            </p>
          </div>
          <div className="studio-banner-actions">
            <button
              type="button"
              className="studio-ask-toggle"
              onClick={() => openOrderSheet({ defaultService: 'club_subscription', plan: selectedPlan })}
            >
              <Send />
              {my ? 'Telegram မှ မေး/မှာမည်' : 'Ask on Telegram'}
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
                  {my ? 'ထွက်မည်' : 'Sign out'}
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
          <a href="#print-packs" className="studio-print-jump-btn">
            {my ? 'Ready-to-Print Paid Books (69–100 THB) ↓' : 'Print-Ready Books (69–100 THB) ↓'}
          </a>
        </div>
      </div>

      {unlockOpen && (
        <form id="vip-unlock" className="studio-unlock-form" onSubmit={handleRedeem}>
          <label htmlFor="pack-unlock-code">
            {my
              ? `ကုဒ်တစ်ခုတည်းဖြင့် အားလုံးဖွင့်မည် (ပုံ ${toMyanmarDigits(PICTURES.length)} ပုံ + ပုံပြင် ${toMyanmarDigits(gifts.length)} ပုဒ် + Birthday 30s MP4)`
              : `1 Key Unlocks ALL: Painting (${PICTURES.length}) + Stories (${gifts.length}) + Birthday (10 themes · 8 songs · 30s MP4)`}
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
              id="pack-unlock-code"
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder={lastCode || 'CLUB-XXXX-XXXX (or TRN- for single PDF)'}
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" disabled={busy}>
              <LockOpen />
              {busy
                ? (my ? 'စစ်ဆေးနေသည်...' : 'Checking...')
                : (my ? 'အားလုံးဖွင့်မည်' : 'Unlock All')}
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
                {my ? 'ဝန်ဆောင်မှု ရွေးချယ်မှာယူရန်' : 'DIRECT ORDER & DEMAND'}
              </span>
              <h3>{sheetTitle}</h3>
              {serviceType === 'club_subscription' && selectedPlan && (
                <p>{my ? selectedPlan.priceMy : selectedPlan.priceEn}</p>
              )}
              {selectedPack && serviceType === 'paid_pack' && (
                <p>
                  {my
                    ? `${toMyanmarDigits(selectedPack.page_count)} မျက်နှာ A4 · ${formatPackPrice(selectedPack, lang)}`
                    : `${selectedPack.page_count} A4 pages · ${formatPackPrice(selectedPack, lang)}`}
                </p>
              )}
            </div>
            <button
              type="button"
              className="studio-order-close"
              aria-label={my ? 'ပိတ်မည်' : 'Close order form'}
              onClick={() => {
                setSheetOpen(false);
                setOrderResult(null);
              }}
            >
              <X />
            </button>
          </div>

          <div className="studio-service-selector">
            <span>{my ? 'စိတ်ဝင်စားသည့် ဝန်ဆောင်မှု' : 'Service Interested In'}</span>
            <div className="studio-service-pills" role="group" aria-label={my ? 'ဝန်ဆောင်မှု ရွေးရန်' : 'Choose service'}>
              {SERVICE_OPTIONS.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  aria-pressed={serviceType === svc.id}
                  onClick={() => {
                    setServiceType(svc.id);
                    if (svc.id === 'paid_pack' && !selectedPack) {
                      setSelectedPack(packs[0] || null);
                    }
                  }}
                >
                  {svc.emoji} {my ? svc.my : svc.en}
                </button>
              ))}
            </div>
          </div>

          <div className="studio-order-grid">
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
              <span>{my ? 'Telegram @username သို့မဟုတ် ဖုန်း' : 'Telegram @handle or Phone'}</span>
              <input
                type="text"
                value={buyerContact}
                onChange={e => setBuyerContact(e.target.value)}
                placeholder={my ? '@username သို့မဟုတ် 09...' : '@username or +61/+66/+95...'}
                maxLength={60}
              />
            </label>
            <label>
              <span>{my ? 'ငွေပေးချေမှုနည်းလမ်း' : 'Payment Method'}</span>
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                {PAYMENT_METHODS.map(method => (
                  <option key={method.id} value={method.id}>
                    {my ? method.my : method.en}
                  </option>
                ))}
              </select>
            </label>
            <label className="studio-order-demand">
              <span>{my ? 'လိုချင်သည့်အချက် / မှတ်ချက် (Custom Demand)' : 'What do you need / Custom Request'}</span>
              <textarea
                rows={2}
                value={customerDemand}
                onChange={e => setCustomerDemand(e.target.value)}
                placeholder={my
                  ? 'ဥပမာ - Trendy Club VIP ဝင်မည် / မွေးနေ့ကတ် / ပုံပြင်စာအုပ်'
                  : 'e.g. Monthly Club VIP pass, custom Birthday Card, or Story Books bundle'}
                maxLength={240}
              />
            </label>
          </div>

          <div className="studio-order-submit-row">
            <button type="submit" className="studio-order-submit" disabled={orderBusy}>
              <Send />
              {orderBusy
                ? (my ? 'ပေးပို့နေသည်...' : 'Sending request...')
                : (my ? 'တောင်းဆိုချက်ပို့ပြီး Telegram ဖွင့်မည်' : 'Send Request & Open Telegram')}
            </button>
          </div>

          {orderResult && (
            <div className="studio-order-confirm">
              <p>
                {orderResult.notified
                  ? (my
                    ? `ပိုင်ရှင်ထံ ${orderResult.serviceLabel} မှာယူမှု (${orderResult.orderRef}) ပို့ပြီးပါပြီ။`
                    : `Owner alerted in Telegram for ${orderResult.serviceLabel} (${orderResult.orderRef}).`)
                  : (my
                    ? `မှာယူမှုစာ (${orderResult.orderRef}) အဆင်သင့်ဖြစ်ပါပြီ — Telegram တွင် ပေးပို့ပါ။`
                    : `Inquiry summary ready (${orderResult.orderRef}) — tap below to send it in Telegram.`)}
              </p>
              <div className="studio-order-confirm-actions">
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
              </div>
            </div>
          )}
        </form>
      )}

      <div id="print-packs" className="studio-single-packs-heading">
        <h3>{my ? 'တစ်အုပ်ချင်း ဝယ်ယူရန် · Ready-to-Print Collector Books' : 'Ready-to-Print Collector & Shop Books (No Canva Needed)'}</h3>
        <div className="studio-compare-wrap" role="region" aria-label="Compare Free vs Paid vs Shop License">
          <table className="studio-compare">
            <thead>
              <tr>
                <th>{my ? 'အချက်အလက်' : 'Feature'}</th>
                <th>{my ? 'အခမဲ့ PDF' : 'Free Home'}</th>
                <th className="is-best">{my ? 'Cozy & Cute 36p' : 'Cozy & Cute 36p'}</th>
                <th>{my ? 'Shop License 109p' : 'Shop License 109p'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{my ? 'စျေးနှုန်း' : 'Price'}</td>
                <td>{my ? 'အခမဲ့' : 'Free'}</td>
                <td className="is-best">
                  <div className="studio-price-stack">
                    <span className="studio-price-old">A$4.99 · 169 THB</span>
                    <span className="studio-price-off">-60% OFF</span>
                    <strong>A$1.99 · 69 THB</strong>
                  </div>
                </td>
                <td>
                  <div className="studio-price-stack">
                    <span className="studio-price-old">A$39.99 · 1,299 THB</span>
                    <span className="studio-price-off">-92% OFF</span>
                    <strong>A$2.99 · 100 THB</strong>
                  </div>
                </td>
              </tr>
              <tr>
                <td>{my ? 'စာမျက်နှာ & အရွယ်' : 'Pages & Format'}</td>
                <td>56p · A4</td>
                <td className="is-best">36p · A4/A5 No-trim</td>
                <td>109p (30 covers + 79 B&amp;W)</td>
              </tr>
              <tr>
                <td>{my ? 'Canva / Edit မလိုဘဲ Print' : 'Zero-Edit Instant Print'}</td>
                <td>✓</td>
                <td className="is-best">✓ Marker-Safe</td>
                <td>✓ Marker-Safe</td>
              </tr>
              <tr>
                <td>{my ? 'ဆိုင် / ကျောင်း ပြန်ရောင်းခွင့်' : 'Commercial Resell License'}</td>
                <td>{my ? 'အိမ်သုံးသာ' : 'Home only'}</td>
                <td className="is-best">{my ? 'ကိုယ်တိုင်သုံး' : 'Personal'}</td>
                <td><strong>{my ? '✓ ပြန်ရောင်းနိုင်' : '✓ Print & Sell'}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="studio-print-badges" aria-label="Print specifications">
          <span>{my ? '✂️ ဖြတ်စရာမလို A4 / A5' : '✂️ Zero-Trim A4 / A5'}</span>
          <span>{my ? '🎨 ရောင်စုံမျက်နှာဖုံး + အဖြူအမည်းအတွင်း' : '🎨 Color Cover + B&W Inside'}</span>
          <span>{my ? '🖊️ Marker-Safe Blank Backs' : '🖊️ Marker-Safe Single-Sided'}</span>
          <span>{my ? '⚡ Edit လုပ်စရာမလို Print တိုက်ရိုက်' : '⚡ Instant Print · Zero Editing'}</span>
        </div>
        <div className="studio-sample-grid" aria-label="Ready-to-print sample preview PDFs">
          {[
            { href: '/samples/cozy-cute-sample.pdf', cover: '/story-thumbs/boba.webp', en: 'Cozy & Cute Sample', my: 'Cozy & Cute နမူနာ', meta: '4p PDF · Zero-trim' },
            { href: '/samples/shop-license-sample.pdf', cover: '/story-thumbs/shiba.webp', en: 'Shop License Sample', my: 'ဆိုင်လိုင်စင် နမူနာ', meta: '4p PDF · Reseller' },
            { href: '/samples/fantasy-adventure-sample.pdf', cover: '/story-thumbs/dragon.webp', en: 'Fantasy Dragon Sample', my: 'နဂါးကမ္ဘာ နမူနာ', meta: '4p PDF · Bold A4' },
            { href: '/samples/kids-future-sample.pdf', cover: '/story-thumbs/cyber.webp', en: 'Future Cyber Sample', my: 'အနာဂတ်ကမ္ဘာ နမူနာ', meta: '4p PDF · Kids A4' },
          ].map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noreferrer" className="studio-sample-card">
              <img src={s.cover} alt={s.en} loading="lazy" decoding="async" />
              <div>
                <strong>{my ? s.my : s.en}</strong>
                <small>{s.meta} · Open PDF ↗</small>
              </div>
            </a>
          ))}
        </div>
      </div>

      <div className="studio-packs">
        {packs.map((pack) => {
          const title = my ? pack.title_my : pack.title_en;
          const summary = my ? pack.summary_my : pack.summary_en;
          const compareAt = formatPackCompareAt(pack, lang);
          const pagesLabel = my
            ? `${toMyanmarDigits(pack.page_count)} မျက်နှာ A4`
            : `${pack.page_count} A4 pages`;

          return (
            <article key={pack.id} className="studio-pack-card">
              <div className="studio-pack-cover">
                <img
                  src={pack.cover_path || '/cover-cyber.jpg'}
                  alt={title}
                  width="160"
                  height="160"
                  loading="lazy"
                />
                <span className="studio-pack-badge">EXCLUSIVE</span>
              </div>
              <div className="studio-pack-body">
                <div className="studio-pack-meta">
                  <span>{pagesLabel}</span>
                  <div className="studio-price-stack is-right">
                    {compareAt && (
                      <div className="studio-price-old-row">
                        <span className="studio-price-old">{compareAt.shortLabel}</span>
                        <span className="studio-price-off">-{compareAt.discountPct}% OFF</span>
                      </div>
                    )}
                    <strong>{formatPackPrice(pack, lang)}</strong>
                  </div>
                </div>
                <h3>{title}</h3>
                <p>{summary}</p>
                <div className="studio-pack-actions">
                  {pack.stripe_payment_link ? (
                    <a href={pack.stripe_payment_link} target="_blank" rel="noreferrer">
                      {my ? 'ကတ်ဖြင့်ဝယ်မည်' : 'Pay with Card'} <ArrowRight />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="studio-pack-order-btn"
                      onClick={() => openOrderSheet({ pack, defaultService: 'paid_pack' })}
                    >
                      {my ? 'Telegram မှဝယ်မည်' : 'Order via Telegram'} <ArrowRight />
                    </button>
                  )}
                  <button
                    type="button"
                    className="studio-pack-code-btn"
                    onClick={() => {
                      setUnlockOpen(true);
                      setError('');
                    }}
                  >
                    <KeyRound />
                    {my ? 'ကုဒ်ရှိပြီးသား' : 'Have code?'}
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
            <strong>{my ? '⭐ သင့်စိတ်ကျေနပ်မှုကို မျှဝေပါ' : '⭐ Rate Your Trendy Studio Experience'}</strong>
            <p>{my ? 'မွေးနေ့ကတ်၊ ပုံပြင်နှင့် ဆေးခြယ်စာအုပ်များ ပိုကောင်းအောင် အကြံပြုပေးပါ။' : 'Help us keep Trendy Studio fast, joyful, and reliable for every family.'}</p>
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
            placeholder={my ? 'အမည် (ထည့်လိုက)' : 'Name (optional)'}
            maxLength={60}
          />
          <input
            type="text"
            value={fbComment}
            onChange={e => setFbComment(e.target.value)}
            placeholder={my ? 'သင့်အကြံပြုချက် ရေးပါ...' : 'Share what you loved or want next...'}
            maxLength={400}
          />
          <button type="submit" disabled={fbBusy}>
            {fbBusy ? (my ? 'ပို့နေသည်...' : 'Sending...') : (my ? 'ပေးပို့မည်' : 'Send Feedback')}
          </button>
        </div>
        {fbStatus && (
          <p className={fbStatus.ok ? 'studio-feedback-ok' : 'studio-unlock-error'} role="status">
            {fbStatus.text}
          </p>
        )}
      </form>
    </section>
  );
}
