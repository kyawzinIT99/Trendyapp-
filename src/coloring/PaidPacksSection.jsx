import { useEffect, useState } from 'react';
import {
  ArrowRight, Check, Copy, Crown, Download, KeyRound, LockOpen, Send, Sparkles, X,
} from 'lucide-react';
import { toMyanmarDigits } from './catalog.js';
import {
  buildTelegramPrefillUrl,
  FALLBACK_PAID_PACKS,
  fetchPaidPacks,
  formatPackOrderSummary,
  formatPackPrice,
  generatePackOrderRef,
  PAYMENT_METHODS,
  redeemPackCode,
  submitPackOrderAlert,
  verifyStripePackSession,
} from './paidPacks.js';

export default function PaidPacksSection({ lang = 'en' }) {
  const my = lang === 'my';
  const [packs, setPacks] = useState(FALLBACK_PAID_PACKS);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unlocked, setUnlocked] = useState(null);

  const [selectedPack, setSelectedPack] = useState(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].id);
  const [customerDemand, setCustomerDemand] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPaidPacks().then((rows) => {
      if (active && Array.isArray(rows) && rows.length > 0) {
        setPacks(rows);
      }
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

    verifyStripePackSession(sessionId, packId)
      .then((result) => {
        if (!active) return;
        setUnlocked(result);
        if (result.unlockCode) setCode(result.unlockCode);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('session_id');
        cleanUrl.searchParams.delete('pack_id');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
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
  }, []);

  async function handleRedeem(event) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError(my ? 'သော့ဖွင့်ကုဒ် ထည့်ပါ။' : 'Please enter your unlock code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await redeemPackCode(trimmed);
      setUnlocked(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openOrderSheet(pack) {
    setSelectedPack(pack);
    setOrderResult(null);
    setCopiedSummary(false);
  }

  async function handleOrderSubmit(event) {
    event.preventDefault();
    if (!selectedPack) return;

    const orderRef = generatePackOrderRef();
    const priceLabel = formatPackPrice(selectedPack, lang);
    const packTitle = my
      ? (selectedPack.title_my || selectedPack.title_en)
      : (selectedPack.title_en || selectedPack.title_my);
    const details = {
      orderRef,
      buyerName: buyerName.trim(),
      buyerContact: buyerContact.trim(),
      paymentMethod,
      customerDemand: customerDemand.trim(),
    };
    const summaryText = formatPackOrderSummary(selectedPack, details, lang);
    const telegramUrl = buildTelegramPrefillUrl(summaryText);

    setOrderBusy(true);
    const alertRes = await submitPackOrderAlert({
      orderRef,
      packId: selectedPack.id,
      packTitle,
      pageCount: selectedPack.page_count,
      priceLabel,
      buyerName: details.buyerName || 'Parent / Shopper',
      buyerContact: details.buyerContact || 'Not provided',
      paymentMethod: details.paymentMethod,
      customerDemand: details.customerDemand || 'Standard Collector Edition PDF',
      lang,
    });
    setOrderBusy(false);

    setOrderResult({
      orderRef,
      notified: alertRes.ok,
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

  return (
    <section id="packs" className="studio-packs-section" aria-label={my ? 'အထူးပုံနှိပ်စာအုပ်များ' : 'Deluxe Print Packs'}>
      <div className="studio-collector-banner">
        <div className="studio-collector-head">
          <div className="studio-collector-title">
            <span className="studio-gold-pill">
              <Crown />
              {my ? "COLLECTOR'S EDITION" : "COLLECTOR'S EDITION"}
            </span>
            <h2>
              <Sparkles />
              {my ? 'အထူး A4 ပုံနှိပ်စာအုပ်များ' : 'Deluxe A4 Print Packs'}
            </h2>
            <p className="studio-perks-line">
              {my
                ? 'မထုတ်ဝေရသေးသော အထူးပုံ ၄ ပုံ · Marker အရောင်စမ်းစာရွက် · VIP ဂုဏ်ပြုလက်မှတ်'
                : '4 Unreleased Exclusive Scenes · Marker Swatch Sheet · VIP Artist Certificate'}
            </p>
          </div>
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

      {unlockOpen && (
        <form className="studio-unlock-form" onSubmit={handleRedeem}>
          <label htmlFor="pack-unlock-code">
            {my ? 'ဝယ်ယူထားသော TRN ကုဒ်ထည့်ပါ' : 'Enter your TRN unlock code'}
          </label>
          <div className="studio-unlock-row">
            <input
              id="pack-unlock-code"
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="TRN-XXXX-XXXX"
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" disabled={busy}>
              <LockOpen />
              {busy
                ? (my ? 'စစ်ဆေးနေသည်...' : 'Checking...')
                : (my ? 'PDF ဖွင့်မည်' : 'Unlock PDF')}
            </button>
          </div>
          {error && <p className="studio-unlock-error" role="alert">{error}</p>}
          {unlocked && (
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

      {selectedPack && (
        <form className="studio-order-sheet" onSubmit={handleOrderSubmit}>
          <div className="studio-order-sheet-head">
            <div>
              <span className="studio-gold-pill">
                {my ? 'တိုက်ရိုက် မှာယူမှုပုံစံ' : 'DIRECT ORDER & DEMAND'}
              </span>
              <h3>{my ? selectedPack.title_my : selectedPack.title_en}</h3>
              <p>
                {my
                  ? `${toMyanmarDigits(selectedPack.page_count)} မျက်နှာ A4 · ${formatPackPrice(selectedPack, lang)}`
                  : `${selectedPack.page_count} A4 pages · ${formatPackPrice(selectedPack, lang)}`}
              </p>
            </div>
            <button
              type="button"
              className="studio-order-close"
              aria-label={my ? 'ပိတ်မည်' : 'Close order form'}
              onClick={() => {
                setSelectedPack(null);
                setOrderResult(null);
              }}
            >
              <X />
            </button>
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
                  ? 'ဥပမာ - ကလေးနာမည် ထည့်ပေးပါ / A4 PDF လိုချင်ပါသည်'
                  : 'e.g. Child name on cover, instant PDF code, custom theme question'}
                maxLength={240}
              />
            </label>
          </div>

          <div className="studio-order-submit-row">
            <button type="submit" className="studio-order-submit" disabled={orderBusy}>
              <Send />
              {orderBusy
                ? (my ? 'ပေးပို့နေသည်...' : 'Sending request...')
                : (my ? 'တောင်းဆိုချက်ပို့ပြီး Telegram ဖွင့်မည်' : 'Send Order & Open Telegram')}
            </button>
          </div>

          {orderResult && (
            <div className="studio-order-confirm">
              <p>
                {orderResult.notified
                  ? (my
                    ? `ပိုင်ရှင်ထံ မှာယူမှု (${orderResult.orderRef}) ပို့ပြီးပါပြီ။`
                    : `Owner alerted in Telegram (${orderResult.orderRef}) with your selected pack and request.`)
                  : (my
                    ? `မှာယူမှုစာ (${orderResult.orderRef}) အဆင်သင့်ဖြစ်ပါပြီ — Telegram တွင် ပေးပို့ပါ။`
                    : `Order summary ready (${orderResult.orderRef}) — tap below to send it in Telegram.`)}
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

      <div className="studio-packs">
        {packs.map((pack) => {
          const title = my ? pack.title_my : pack.title_en;
          const summary = my ? pack.summary_my : pack.summary_en;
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
                  <strong>{formatPackPrice(pack, lang)}</strong>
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
                      onClick={() => openOrderSheet(pack)}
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
    </section>
  );
}
